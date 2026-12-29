import './admin.css';
import './ticker.css';
import './theme.css';
import './palette.css';
import './workboard.css';
import './lime.css';
import './mint.css';
import './sales-widgets.css';
import './product-list.css';
import './extra.css';
import './clarity.css';
import './channel-product-cards.css';
import './agent-history.css';
import './mail-desk.css';
import './viewport.css';
import './sunny.css';
export const metadata = {title: 'PHARMCLE | 이커머스 운영센터', description: '팜클 통합 이커머스 운영센터', manifest:'/sunny-app.webmanifest'};
export default function Layout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="ko"><body>{children}</body></html>;
}
