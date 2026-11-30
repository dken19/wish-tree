import { Fragment, type ReactNode } from 'react'

// ĐỊNH DẠNG BÀI TRẢI LÒNG: Markdown RẤT NHỎ, lưu dạng chữ thuần (KHÔNG HTML -> không XSS):
//   **đậm**  *nghiêng*  ==tô sáng==   dòng "> " = trích dẫn   dòng "- " = gạch đầu dòng
// Đoạn văn cách nhau bằng dòng trống; xuống dòng trong đoạn giữ nguyên (white-space: pre-line).
// Render thành phần tử React (chữ luôn được escape). Bỏ ký hiệu cho excerpt: `stripFormat` ở lib/forum.

const INLINE = /\*\*(.+?)\*\*|==(.+?)==|\*(?!\s)(.+?)\*/

function inline(s: string, key = 0): ReactNode[] {
  const out: ReactNode[] = []
  let rest = s
  let k = key
  while (rest) {
    const m = INLINE.exec(rest)
    if (!m) {
      out.push(rest)
      break
    }
    if (m.index) out.push(rest.slice(0, m.index))
    if (m[1] !== undefined) out.push(<strong key={k++}>{inline(m[1], k * 100)}</strong>)
    else if (m[2] !== undefined) out.push(<mark key={k++}>{inline(m[2], k * 100)}</mark>)
    else out.push(<em key={k++}>{inline(m[3], k * 100)}</em>)
    rest = rest.slice(m.index + m[0].length)
  }
  return out
}

/** Một đoạn: gom các dòng liền nhau cùng loại (trích dẫn / danh sách / chữ thường). */
function block(text: string, bi: number): ReactNode[] {
  const lines = text.split('\n')
  const groups: { kind: 'q' | 'li' | 'p'; lines: string[] }[] = []
  for (const line of lines) {
    const kind = /^>\s?/.test(line) ? 'q' : /^[-•]\s+/.test(line) ? 'li' : 'p'
    const body = kind === 'q' ? line.replace(/^>\s?/, '') : kind === 'li' ? line.replace(/^[-•]\s+/, '') : line
    const last = groups[groups.length - 1]
    if (last && last.kind === kind) last.lines.push(body)
    else groups.push({ kind, lines: [body] })
  }
  return groups.map((g, gi) => {
    const key = `${bi}-${gi}`
    if (g.kind === 'li')
      return (
        <ul key={key}>
          {g.lines.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>
      )
    const content = g.lines.map((l, i) => (
      <Fragment key={i}>
        {i > 0 && '\n'}
        {inline(l)}
      </Fragment>
    ))
    return g.kind === 'q' ? (
      <blockquote key={key}>
        <p>{content}</p>
      </blockquote>
    ) : (
      <p key={key}>{content}</p>
    )
  })
}

export default function RichText({ text }: { text: string }) {
  return <>{text.split(/\n{2,}/).flatMap((b, i) => block(b, i))}</>
}
