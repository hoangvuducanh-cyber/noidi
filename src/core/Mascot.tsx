/**
 * Tiểu Vân (đệ tử) & Sư phụ Hạc: the app's original chibi xianxia mascots, generated specifically for Nói Đi.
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
  hello: [
    'Đạo hữu tới rồi! Hôm nay luyện vài câu tăng tu vi nha',
    'Sư phụ Hạc pha trà đợi con mở mic nãy giờ đó!',
    'Vào nạp linh khí 5 phút thôi, Tiểu Vân hứa không ép!',
    'Hế lô đạo hữu! Luyện khẩu ngữ nào, đừng lười nha',
  ],
  correct: [
    'Ủa? Khẩu ngữ đột phá rồi kìa, chuẩn như bản xứ!',
    'Linh khí dâng trào! Nói mượt không cần chỉnh luôn',
    'Sư phụ Hạc gật râu khen hay, phát âm quá đỉnh!',
    'Tiểu Vân vỗ tay rần rần, lên công lực thấy rõ nha',
    'Chuẩn bài rồi! Đạo hữu sắp thành tiên nói tiếng Anh!',
  ],
  streak: [
    'Linh hỏa đang cháy hừng hực, đừng để tắt chuỗi nha!',
    'Tu luyện liền mạch thế này sớm muộn cũng độ kiếp!',
    'Chuỗi ngày đỉnh nóc! Sư phụ Hạc rót trà chúc mừng',
    'Giữ lửa linh khí mỗi ngày, quên sao nổi tiếng Anh!',
  ],
  wrong: [
    'Hơi tẩu hỏa nhập ma xíu thôi, nói lại phát ăn ngay!',
    'Độ kiếp trượt nhẹ! Tiểu Vân cũng hay vấp, thử lại nha',
    'Sư phụ che mặt cười: lệch một ly, luyện lại liền!',
    'Sai là lúc nạp thêm công lực, bình tĩnh làm lại nào',
  ],
  tired: [
    'Mệt thì bế quan nghỉ ngơi, mai Tiểu Vân gọi dậy nha',
    'Tu luyện cần đều đặn, ít mà chắc hơn cày quá sức',
    'Cạn linh khí rồi hả? Nghỉ xíu uống trà rồi chiến tiếp',
  ],
  done: [
    'Xuất quan thành công! Tự thưởng ly trà sữa đi đạo hữu',
    'Hôm nay công lực tăng vù vù, Sư phụ Hạc tự hào ghê!',
    'Xong buổi luyện rồi! Tiểu Vân tung pháo hoa chúc mừng',
    'Độ kiếp hôm nay gọn ơ, mai mình tu tiếp nha!',
  ],
  perfect: [
    '100 điểm linh phù! Ai cho đạo hữu giỏi dữ vậy trời?',
    'Không trượt phát nào! Chính thức phi thăng khẩu ngữ!',
    'Đột phá đại viên mãn! Sư phụ bay cả râu vì quá đỉnh!',
    'Trọn điểm tuyệt đối, ra nước ngoài nói gió bay luôn!',
  ],
  empty: [
    'Động phủ trống trơn... đi thu nạp vài câu mới nha!',
    'Chưa có bí kíp nào ở đây, Tiểu Vân đợi con mở bài đó',
    'Sư phụ soi mãi chưa thấy thẻ nào, vào học thôi nào!',
  ],
  thinking: [
    'Để Tiểu Vân tụ linh khí coi thử câu này…',
    'Sư phụ Hạc đang vuốt râu nghe con nói nè…',
    'Khoan đã, để coi công lực phát âm tới đâu nào…',
  ],
  wow: [
    'Ố dề! Đột phá cảnh giới mới rồi kìa đạo hữu ơi!',
    'Tiểu Vân xỉu ngang! Tu vi tiếng Anh tăng quá gắt!',
    'Thiên kiếp gì tầm này, Sư phụ Hạc chấn động luôn!',
  ],
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
export const mascotLine = (mood: Mood) => pick(LINES[mood])
export const mascotSrc = (name: string) => `${base}mascot/${name}.webp`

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
