import { BRAND } from '../../../content/site.config';
import { href } from '../seo/meta';

export function SiteHeader() {
  return (
    <header className="site-header wrap">
      <a className="site-logo" href={href('/')}>
        途<span>谱</span> · 学习路线
      </a>
      <nav className="site-nav" aria-label="主导航">
        <a href={href('routes/')}>学习路线</a>
        <a href={href('guides/')}>指南</a>
        <a href={href('templates/')}>模板库</a>
        <a href={href('faq/')}>FAQ</a>
        <a href={href('about/')}>关于</a>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="site-footer-cols">
          <div>
            <h4>学习路线</h4>
            <ul>
              <li><a href={href('routes/code/')}>编程与 AI</a></li>
              <li><a href={href('routes/language/')}>语言学习</a></li>
              <li><a href={href('routes/product/')}>产品与商业</a></li>
              <li><a href={href('routes/')}>全部领域 →</a></li>
            </ul>
          </div>
          <div>
            <h4>指南</h4>
            <ul>
              <li><a href={href('guides/')}>自学方法论</a></li>
              <li><a href={href('templates/')}>路线模板库</a></li>
            </ul>
          </div>
          <div>
            <h4>了解</h4>
            <ul>
              <li><a href={href('faq/')}>常见问题</a></li>
              <li><a href={href('about/')}>关于途谱</a></li>
              <li><a href={href('privacy/')}>隐私政策</a></li>
              <li><a href={href('contact/')}>联系</a></li>
            </ul>
          </div>
          <div>
            <h4>工具</h4>
            <ul>
              <li><a href={href('/')}>生成我的路线 ↗</a></li>
              <li><a href={href('llms.txt')}>llms.txt</a></li>
            </ul>
          </div>
        </div>
        <div className="site-footer-base">
          <span>{BRAND.name} — 输入一句想法，走成一条路。</span>
          <span>NO ACCOUNT · NO CLOUD · JUST A ROUTE</span>
        </div>
      </div>
    </footer>
  );
}

export function Crumbs({ items }: { items: { name: string; path?: string }[] }) {
  return (
    <nav className="crumbs wrap" aria-label="面包屑">
      <a href={href('/')}>首页</a>
      {items.map((item) => (
        <span key={item.name}>
          <span className="sep"> / </span>
          {item.path ? <a href={href(item.path)}>{item.name}</a> : <span>{item.name}</span>}
        </span>
      ))}
    </nav>
  );
}
