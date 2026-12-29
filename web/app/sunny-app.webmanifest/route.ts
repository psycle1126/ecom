export function GET() {
  return Response.json({
    id: '/', name: '팜클 이커머스', short_name: '팜클', start_url: '/',
    display: 'standalone', background_color: '#eaf6f4', theme_color: '#16777a',
    icons: [{src:'/pharmcle_mark.webp', sizes:'any', type:'image/webp'}],
  });
}
