type Props = { message: string; onRetry?: () => void }

export default function ErrorBox({ message, onRetry }: Props) {
  return (
    <div className="notice" role="alert">
      <strong>불러오지 못했어요</strong>
      <div className="muted" style={{ fontSize: 13, margin: '4px 0 8px' }}>
        인터넷 연결을 확인해 주세요. 오래 안 쓰셨다면 Supabase 프로젝트가 잠들었을 수 있어요. ({message})
      </div>
      {onRetry && (
        <button type="button" className="btn small" onClick={onRetry}>
          다시 시도
        </button>
      )}
    </div>
  )
}
