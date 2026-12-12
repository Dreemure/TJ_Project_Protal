/**
 * v-html 的轻量净化器。
 *
 * 富文本（课程名高亮、题干、选项、解析）由后端提供、最终都走 v-html，
 * 这里只放行固定标签/属性白名单，并校验 URL 协议、剔除事件处理器与危险样式。
 * 白名单外的标签会被展开（保留文字），脚本类标签整段丢弃。
 *
 * ⚠️ 这是够用的白名单实现，不等于浏览器级 XSS 防护；项目能装依赖时应替换为 DOMPurify。
 */

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'div',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'ins',
  'sub',
  'sup',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'figure',
  'figcaption',
])

/** 命中即整段删除（连同内容） */
const DROPPED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'template',
  'svg',
  'math',
  'noscript',
])

const GLOBAL_ATTRS = new Set(['class', 'title', 'dir', 'lang', 'style'])

const TAG_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'target', 'rel']),
  img: new Set(['src', 'alt', 'width', 'height', 'loading']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan']),
  ol: new Set(['start']),
  li: new Set(['value']),
  table: new Set(['border', 'cellpadding', 'cellspacing']),
}

const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:'])
const DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i
const DANGEROUS_STYLE = /expression\s*\(|url\s*\(|javascript:|vbscript:|behavior\s*:|-moz-binding|@import/i

function isSafeUrl(value: string, isImage: boolean): boolean {
  const url = value.trim()
  if (url === '' || url.startsWith('#') || url.startsWith('/')) return true
  if (isImage && DATA_IMAGE.test(url)) return true
  try {
    return SAFE_SCHEMES.has(new URL(url, 'https://example.invalid/').protocol)
  } catch {
    return false
  }
}

function sanitizeElement(el: Element): void {
  const tag = el.tagName.toLowerCase()

  if (DROPPED_TAGS.has(tag)) {
    el.remove()
    return
  }

  if (!ALLOWED_TAGS.has(tag)) {
    // 未知标签先净化子树，再展开成纯节点（保留文字，不保留标签）
    for (const child of Array.from(el.children)) sanitizeElement(child)
    el.replaceWith(...Array.from(el.childNodes))
    return
  }

  const allowed = TAG_ATTRS[tag]
  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase()
    const keep =
      !name.startsWith('on') && (GLOBAL_ATTRS.has(name) || (allowed?.has(name) ?? false))

    if (!keep) {
      el.removeAttribute(attr.name)
      continue
    }
    if (name === 'style') {
      if (DANGEROUS_STYLE.test(attr.value)) el.removeAttribute(attr.name)
      continue
    }
    if (name === 'href' || name === 'src') {
      if (!isSafeUrl(attr.value, name === 'src' && tag === 'img')) el.removeAttribute(attr.name)
    }
  }

  if (tag === 'a' && el.getAttribute('target') === '_blank') {
    el.setAttribute('rel', 'noopener noreferrer')
  }

  for (const child of Array.from(el.children)) sanitizeElement(child)
}

/** 返回可安全交给 v-html 的 HTML；非浏览器环境（SSR）直接返回空串 */
export function sanitizeHtml(html: string | null | undefined): string {
  const source = html?.trim()
  if (!source) return ''
  if (typeof DOMParser === 'undefined') return ''

  const doc = new DOMParser().parseFromString(`<body>${source}</body>`, 'text/html')

  for (const node of Array.from(doc.body.childNodes)) {
    if (node.nodeType === Node.COMMENT_NODE) {
      node.remove()
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      sanitizeElement(node as Element)
    }
  }

  return doc.body.innerHTML
}
