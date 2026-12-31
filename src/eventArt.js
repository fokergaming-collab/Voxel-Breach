// Cut-pixel silhouettes with two bevels. Shared between the title and HUD.
const emblems={
  blood:[
    'M8 1h8v2h4v3h2v4h1v5h-2v4h-3v2h-3v2H9v-2H6v-2H3v-4H1V9h2V6h2V3h3z',
    'M14 2h3v2h3v3h2v3h1v5h-2v4h-3v2h-3v2H9v-2H6v-2h6v-2h4v-3h2V8h-2V5h-2zM5 10h4v4H5zm6-4h3v3h-3zm1 7h2v2h-2z',
    'M4 7h2V5h3V3h5v2h-4v2H7v2H4zM3 11h1v3H3z'],
  meteors:[
    'M1 14h2v-3h3V8h3V6h3V4h5V2h6v5h-2v5h-2v3h-2v3h-3v3h-3v2H5v-2H3v-2H1z',
    'M3 14h3v-3h6v2h2v5h-2v3H5v-2H3zM15 10h2V8h3v2h-2v2h-3z',
    'M4 15h2v-2h4v2H7v3H4zm7-6h2V7h4V5h3v1h-2v2h-4v2h-3z'],
  gravity:[
    'M10 1h4v3h3v3h3v3h3v3h-7v6H8v-6H1v-3h3V7h3V4h3zM2 17h3v3H2zm17-2h4v4h-4zM7 21h10v2H7z',
    'M12 3h2v3h3v3h3v2h-6v6h-2zM8 21h8v1H8z',
    'M6 9h2V6h2V4h2v3h-2v3H6zm3 3h2v5H9z'],
  gold:[
    'M5 3h14v2h2v3h2v4h-2v2h-2v2h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-2H3v-2H1V8h2V5h2z',
    'M2 10h20v2h-2v2h-2v2h-2v2h-2v2h-2v-2h1v-4h2v-4H8v4h2v4H8v-2H6v-2H4v-2H2zM9 4h6v2h2v3H7V6h2z',
    'M4 7h2V5h3v2H7v2H4zm5 4h5v2h-2v4h-1v-3H9zm8-6h2v3h-2z'],
  invasion:[
    'M6 2h12v2h3v3h2v9h-5v5h-3v-3h-2v4h-2v-4H9v3H6v-5H1V7h2V4h3z',
    'M4 9h3v1h3v5H5v-2H4zm16 0h-3v1h-3v5h5v-2h1zM11 15h2v2h-2z',
    'M5 6h2V4h9v2H8v2H5zm13 0h2v2h-2z'],
  hunter:[
    'M1 1h3v3h3v2h10V4h3V1h3v12h-2v4h-4v3h-3v3h-4v-3H7v-3H3v-4H1z',
    'M3 7h2v2h3v2h2v4H6v-2H3zm18 0h-2v2h-3v2h-2v4h4v-2h3zM9 17h6v2h-2v2h-2v-2H9z',
    'M5 11h3v2H5zm11 0h3v2h-3zm-6-3h4v2h-4z'],
  rift:[
    'M6 2h9v3h-2v3h-3v4H7v2h3v4H6v-3H3v-3H1V7h2V4h3zm12 4v3h3v3h2v5h-2v3h-3v2H9v-3h2v-3h3v-4h3v-2h-3V6z',
    'M3 8h4V6h3v2H8v3H3zm13 5h4v3h-3v2h-3v-2h2z',
    'M15 1h3v2h-2v3h-2v4h2v2h-3v4h-2v3H9v3H6v-2h2v-3h2v-4H8v-2h3V8h2V4h2z'],
  ammo:[
    'M1 8h2V6h6v2h2v2h2V8h2V6h6v2h2v8h-2v2h-6v-2h-2v-2h-2v2H9v2H3v-2H1z',
    'M4 10h4v1h1v2H8v1H4zm12 0h4v4h-4v-1h-1v-2h1z',
    'M3 8h5v1H3zm13 0h5v1h-5zm-6 3h2v2h-2z']
}
export function eventArt(id){
  const [base,shade,rim]=emblems[id]
  return `<svg class="event-art" aria-hidden="true" viewBox="0 0 24 24" shape-rendering="crispEdges">
    <path d="${base}" fill="currentColor"/><path d="${shade}" fill="#190c32" opacity=".65"/>
    <path d="${rim}" fill="#fff9dc"/></svg>`
}
