'use client'
import { useEffect, useState } from 'react'
import Icon from '@/components/ui/Icon'
import { formatUserCode } from '@/lib/grove'
import { DEMO, api, copyText } from './shared'

/** "Mã của bạn": 8 ký tự để bạn bè mời vào Cây của tôi (thay cho email). Tải lười /api/me/code. */
export default function UserCode() {
  const [code, setCode] = useState<string | null>(DEMO ? 'K7MQ2X9A' : null)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (DEMO) return
    let alive = true
    api<{ code: string }>('/api/me/code')
      .then(({ ok, body }) => alive && ok && setCode(body.code))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  if (!code) return null
  return (
    <section className="gv-code" aria-label="Mã người dùng của bạn">
      <div>
        <span className="gv-code-k">Mã của bạn</span>
        <b className="gv-code-v">{formatUserCode(code)}</b>
        <span className="gv-code-hint">Gửi mã này cho bạn bè để họ mời bạn vào cây, khỏi cần đưa email.</span>
      </div>
      <button
        className="pg-btn"
        onClick={async () => {
          await copyText(formatUserCode(code))
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
        aria-live="polite"
      >
        <Icon name={copied ? 'check' : 'link'} size={16} />
        {copied ? 'Đã chép' : 'Chép mã'}
      </button>
    </section>
  )
}
