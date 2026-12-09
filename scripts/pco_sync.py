import sys
from pathlib import Path
ROOT=Path('C:/Users/crazy/Desktop/GPT/farmcl-ecommerce-manager')
sys.path.insert(0,str(ROOT))
def failure_hook(kind,value,tb):
    try:
        from scripts.cloud_sync_log import record
        record('BIMS_SCHEDULED','BIMS_PCO','FAILED','PCO collection failed: '+kind.__name__)
    except Exception:
        pass
    print('PCO collection failed: '+kind.__name__+'; no success recorded',file=sys.stderr)
sys.excepthook=failure_hook
s=(ROOT/'farmcl/aside_bims.py').read_text(encoding='utf-8')
s=s.replace('http://www.bimserp.co.kr','https://www.bims.co.kr')
s=s.replace('[str(ASIDE_EXE),','[str(ASIDE_EXE), "--host", "local",')
s=s.replace("await p.locator('#dept').selectOption('7777');", "await p.locator('#dept').selectOption('7777');await p.locator('#dstr').selectOption('D11');")
s=s.replace('"await snapshot(p);"','""')
s=s.replace('"await p.getByRole(\'button\',{name:\'조회\'}).click();"','""')
s=s.replace('"const result=await snapshot(p);"','""')
s=s.replace('"if(result.tree.includes(\'Refreshing...\'))"','""')
s=s.replace('"await p.getByText(\'Refreshing...\').waitFor({state:\'hidden\',timeout:45000});"','""')
ns={'__package__':'farmcl'}
exec(s,ns)
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
now=datetime.now(ZoneInfo('Asia/Seoul'))
if '--scheduled' in sys.argv:
    import holidays
    if now.weekday()>4 or now.date() in holidays.country_holidays('KR',years=now.year):
        print('SKIPPED non-working day');sys.exit(0)
start=str(now.date()-timedelta(days=30));end=str(now.date())
p=Path(sys.argv[sys.argv.index('--file')+1]) if '--file' in sys.argv else ns['export_basic_sales'](start,end)
from farmcl.bims_sales import read_bims_export
rows=read_bims_export(p,start,end)
if any(r['distribution']!='온라인PCO(잡스프로)' for r in rows): raise RuntimeError('Unexpected distribution')
print('EXPORT_PATH',p)
print('VALIDATED',len(rows),round(sum(r['supply'] for r in rows)),max(r['sale_date'] for r in rows))
if '--apply' in sys.argv:
    import psycopg
    from decimal import Decimal
    from scripts.cloud_credentials import transaction_url
    from scripts.cloud_sync_log import record
    expected=sum(Decimal(str(r['supply'])) for r in rows)
    source=f'BIMS:PCO:{start}:{end}'
    with psycopg.connect(transaction_url(),prepare_threshold=None) as conn:
        with conn.cursor() as c:
            c.execute('SELECT pg_advisory_xact_lock(9211276)')
            c.execute("SELECT count(*) FROM actual_sales WHERE distribution=%s AND sale_date BETWEEN %s AND %s AND source_hash NOT LIKE 'BIMS:%%'",('온라인PCO(잡스프로)',start,end))
            if c.fetchone()[0]: raise RuntimeError('Non-BIMS rows overlap; manual reconciliation needed')
            c.execute('SELECT item_code,unit_cost FROM erp_item_costs')
            costs=dict(c.fetchall())
            c.execute("DELETE FROM actual_sales WHERE distribution=%s AND sale_date BETWEEN %s AND %s AND source_hash LIKE 'BIMS:%%'",('온라인PCO(잡스프로)',start,end))
            with c.copy('COPY actual_sales (source_hash,row_no,sale_date,channel,customer,distribution,product_id,quantity,supply_amount,vat,total,product_name,profit,item_code,unit_cost) FROM STDIN') as cp:
                for i,r in enumerate(rows):
                    cost=costs.get(r['sku'])
                    profit=Decimal(str(r['supply']))-Decimal(str(r['quantity']))*cost if cost is not None else None
                    cp.write_row((source,i,r['sale_date'],r['customer'],r['customer'],r['distribution'],None,r['quantity'],r['supply'],r['vat'],r['total'],r['name'],profit,r['sku'],cost))
            c.execute('SELECT count(*),coalesce(sum(supply_amount),0),max(sale_date) FROM actual_sales WHERE source_hash=%s',(source,))
            count,total,latest=c.fetchone()
            if count!=len(rows) or abs(Decimal(str(total))-expected)>Decimal('0.01'): raise RuntimeError('Row or supply verification failed; rollback')
    record('BIMS_SCHEDULED','BIMS_PCO','SUCCESS',f'PCO only {start}..{end}; {count} rows; supply {expected}; latest {latest}',count)
    print('IMPORTED',count,round(expected),latest)
    if '--file' not in sys.argv:
        p.unlink(missing_ok=True)
