import { describe, expect, it } from 'vite-plus/test'

import { sanitizeHtml } from '@/utils/sanitizeHtml'

describe('sanitizeHtml', () => {
  it('保留白名单标签与常规属性', () => {
    expect(sanitizeHtml('<p class="a"><strong>重点</strong> <em>弱化</em></p>')).toBe(
      '<p class="a"><strong>重点</strong> <em>弱化</em></p>',
    )
  })

  it('整段丢弃 script / style / iframe', () => {
    const html = '<p>ok</p><script>alert(1)</script><style>body{}</style><iframe src="x" />'
    expect(sanitizeHtml(html)).toBe('<p>ok</p>')
  })

  it('剔除事件处理器属性', () => {
    expect(sanitizeHtml('<img src="https://a/b.png" onerror="alert(1)" alt="x" />')).toBe(
      '<img src="https://a/b.png" alt="x">',
    )
  })

  it('拦截 javascript: 与 vbscript: 链接', () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(sanitizeHtml('<a href="vbscript:msgbox">x</a>')).toBe('<a>x</a>')
  })

  it('img 允许 data:image，拒绝 data:text/html', () => {
    expect(sanitizeHtml('<img src="data:image/png;base64,AAAA" />')).toBe(
      '<img src="data:image/png;base64,AAAA">',
    )
    expect(sanitizeHtml('<img src="data:text/html,<script>x</script>" />')).toBe('<img>')
  })

  it('未知标签展开但保留文字', () => {
    expect(sanitizeHtml('<custom-tag><b>文字</b></custom-tag>')).toBe('<b>文字</b>')
  })

  it('未知标签内的脚本仍然被丢弃', () => {
    expect(sanitizeHtml('<unknown><script>alert(1)</script>安全</unknown>')).toBe('安全')
  })

  it('target=_blank 自动补 rel', () => {
    expect(sanitizeHtml('<a href="https://x.com" target="_blank">链</a>')).toBe(
      '<a href="https://x.com" target="_blank" rel="noopener noreferrer">链</a>',
    )
  })

  it('剔除危险 style，保留普通 style', () => {
    expect(sanitizeHtml('<p style="color:red">x</p>')).toBe('<p style="color:red">x</p>')
    expect(sanitizeHtml('<p style="background:url(javascript:alert(1))">x</p>')).toBe('<p>x</p>')
  })

  it('空输入返回空串', () => {
    expect(sanitizeHtml(undefined)).toBe('')
    expect(sanitizeHtml('   ')).toBe('')
  })
})
