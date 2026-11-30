import { useSession } from './session'

export default function LogoutButton() {
  const { signOut } = useSession()
  return (
    <button type="button" className="btn small" style={{ width: '100%', justifyContent: 'center' }} onClick={() => void signOut()}>
      로그아웃
    </button>
  )
}
