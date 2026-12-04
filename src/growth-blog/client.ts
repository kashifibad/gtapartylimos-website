import {readArticleFeed} from './content-adapter.mjs';
import type {Article} from './content-adapter.mjs';
import {config} from './config';
export function pageNumber(raw:string|null){return raw&&/^[1-9][0-9]{0,3}$/.test(raw)?Math.min(Number(raw),1112):1;}
export function blogPageHref(page: number) {
 return config.index + (page > 1 ? '?page=' + page : '');
}

export function blogBackHref(referrer = document.referrer, origin = window.location.origin) {
 try {
  const from = new URL(referrer);
  if (from.origin === origin && route(from.pathname)?.kind === 'index') {
   return blogPageHref(pageNumber(from.searchParams.get('page')));
  }
 } catch { /* The article may have been opened directly. */ }
 return config.index;
}
export function route(pathname:string){const path=pathname.replace(/\/$/,'');if(path===config.index.replace(/\/$/,''))return {kind:'index' as const};if(!pathname.startsWith(config.prefix))return null;const slug=pathname.slice(config.prefix.length).replace(/\/$/,'');return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)?{kind:'article' as const,slug}:{kind:'missing' as const};}

async function requestArticles(options: {slug:string} | {limit:number;offset:number},transport:typeof fetch){
 const safeTransport=async(address:URL,init?:RequestInit)=>{const u=new URL(address),root=new URL(config.endpoint);if(u.origin!==root.origin||!(u.pathname===root.pathname||u.pathname.startsWith(root.pathname+'/')&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(u.pathname.slice(root.pathname.length+1))))throw Error('Article source does not match this website');return transport('/api/growth-articles'+u.pathname.slice(root.pathname.length)+u.search,{...init,credentials:'omit'});};
 return readArticleFeed({endpoint:config.endpoint,canonicalOrigin:config.website,...options,expectedSiteId:config.site_id,requireAttestation:true,transport:safeTransport});
}

export function hasValidArticlePaths(articles: Article[]) {
 return articles.every(article => article.canonical_url === config.website + config.prefix + article.slug + '/');
}

export async function readBlog(pathname:string,search:string,transport:typeof fetch=fetch){
 const selected=route(pathname);if(!selected)return null;if(selected.kind==='missing')return {available:true,articles:[],total:0,kind:'missing' as const,page:1,pages:1,canonical:''};
 const page=selected.kind==='index'?pageNumber(new URLSearchParams(search).get('page')):1;
 const v=await requestArticles(selected.kind==='article'?{slug:selected.slug}:{limit:config.page_size,offset:(page-1)*config.page_size},transport);
 if(!hasValidArticlePaths(v.articles))return {...v,available:false,articles:[],page,pages:1,kind:selected.kind,canonical:''};
 return {...v,page,pages:Math.max(1,Math.ceil(v.total/config.page_size)),kind:selected.kind,canonical:selected.kind==='article'?(v.articles[0]?.canonical_url||''):config.website+blogPageHref(page)};
}

export async function readLatestArticles(transport: typeof fetch = fetch) {
 const limit = 3;
 const feed = await requestArticles({limit,offset:0},transport);
 return feed.available && hasValidArticlePaths(feed.articles)
   ? feed.articles.slice().sort((a,b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0,limit)
   : [];
}
