/**
 * Mướp (cat) & Cún (dog): the app's mascots. Art is Microsoft Fluent Emoji 3D (MIT, public/mascot/LICENSE-fluentui-emoji.txt).
 * Use <Mascot mood="..."/> for a picture with a meme-style line, or mascotLine(mood) for the text only.
 */
const base = import.meta.env.BASE_URL

export type Mood = 'hello' | 'correct' | 'streak' | 'wrong' | 'tired' | 'done' | 'perfect' | 'empty' | 'thinking' | 'wow'

const ART: Record<Mood, string[]> = {
  hello: ['cat', 'dog'],
  correct: ['cat-happy', 'dog'],
  streak: ['fire', 'cat-happy'],
  wrong: ['cat-weary', 'clown'],
  tired: ['sleep', 'cat-weary'],
  done: ['party', 'cat-love'],
  perfect: ['100', 'mindblown', 'trophy'],
  empty: ['cat-pout', 'monocle'],
  thinking: ['monocle', 'brain'],
  wow: ['mindblown', 'cat-love'],
}

const LINES: Record<Mood, string[]> = {
  hello: ['Hế lô! Hôm nay nói vài câu cho mồm quen nha 😼', 'Cún đợi mày nãy giờ đó 🐶', 'Vào học 5 phút thôi, hứa đó!'],
  correct: ['Ủa? Giỏi dữ vậy trời 😳', 'Chuẩn không cần chỉnh!', 'Nói như Tây luôn á 🤌', 'Ét ô ét... à không, đúng rồi!', 'Mướp vỗ tay bôm bốp 👏'],
  streak: ['Chuỗi đang cháy, đừng để tắt lửa 🔥', 'Ngày thứ mấy rồi? Đỉnh nóc kịch trần!', 'Lửa này mà tắt thì Cún buồn lắm á'],
  wrong: ['Sai rồi nè, nhưng không sao, Mướp cũng từng sai 🙃', 'Hơi lệch xíu thôi, làm lại phát ăn ngay', 'Cú lừa! Thử lại nha 🤡', 'Sai là để nhớ lâu hơn đó'],
  tired: ['Mệt thì nghỉ, mai Mướp nhắc 😴', 'Học ít mà đều còn hơn học nhiều rồi bỏ'],
  done: ['Xong bài! Thưởng 1 ly trà sữa đi 🧋', 'Hôm nay tới đây là quá xịn rồi 🎉', 'Cún tự hào về mày ghê 🐶'],
  perfect: ['100 điểm! Ai cho mày giỏi vậy? 💯', 'Không sai câu nào, gắt!', 'Nói vậy ra nước ngoài khỏi lo 😎'],
  empty: ['Trống trơn... đi học thêm vài câu đi 👀', 'Chưa có gì ở đây hết á'],
  thinking: ['Để Mướp coi thử...', 'Đang nghe mày nói nè 🤔'],
  wow: ['Ố dề! Lên cấp rồi kìa 🤯', 'Mướp xỉu ngang vì quá giỏi 😻'],
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
export const mascotLine = (mood: Mood) => pick(LINES[mood])
export const mascotSrc = (name: string) => `${base}mascot/${name}.png`

export function Mascot({ mood, size = 72, line, bubble = true }: { mood: Mood; size?: number; line?: string; bubble?: boolean }) {
  const img = pick(ART[mood])
  const text = line ?? mascotLine(mood)
  return (
    <div className="mascot" data-mood={mood}>
      <img src={mascotSrc(img)} width={size} height={size} alt="" draggable={false} />
      {bubble && <div className="mascot-bubble">{text}</div>}
    </div>
  )
}
