import type { Metadata } from 'next'
import { WishBoard } from '@/components/wish/WishBoard'

export const metadata: Metadata = {
  title: '새로 만들 놀이 고르기',
  description:
    '선생님과 학생이 올린 «이런 놀이 만들어 주세요» 부탁을 모아 보고, 필요한 부탁에 «나도 필요해요»를 눌러 다음에 만들 놀이를 함께 고르는 곳',
}

// «이런 놀이 만들어 주세요» 모아 보기(2027-01-02) — 학생·선생님 모두. 글쓴이 이름·학교는 받지 않는다
export default function WishPage() {
  return (
    <div className="relative min-h-screen pt-20 md:pt-24 pb-16">
      <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
        <h1 className="mb-1 text-xl font-bold text-fg md:text-2xl">새로 만들 놀이 고르기</h1>
        <p className="mb-6 text-sm text-muted-fg">필요한 부탁에 «나도 필요해요»를 눌러 주세요.</p>
        <WishBoard />
      </div>
    </div>
  )
}
