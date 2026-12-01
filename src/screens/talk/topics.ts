import { today } from '../../core/text'

export interface FreeTopic {
  id: string
  vi: string
  goal: string
  opener: string
  starters: string[]
}

export const FREE_TOPICS: FreeTopic[] = [
  {
    id: 'morning-coffee',
    vi: 'Cà phê sáng & thói quen đầu ngày',
    goal: 'Talk about your morning routine and favorite morning drink',
    opener: 'Hey! Good to see you. Are you a coffee person in the morning, or do you prefer something else?',
    starters: ['I usually start my day with iced milk coffee.', 'I wake up around seven and get ready quickly.', 'What do you usually drink in the morning?'],
  },
  {
    id: 'street-food',
    vi: 'Món ăn đường phố yêu thích',
    goal: 'Recommend a favorite Vietnamese street food to a friend',
    opener: 'I am starving! If you could recommend one street food dish right now, what would it be?',
    starters: ['You should definitely try banh mi with grilled pork.', 'My favorite is pho, especially on a rainy day.', 'Have you ever tried Vietnamese iced coffee?'],
  },
  {
    id: 'weekend-plans',
    vi: 'Kế hoạch cuối tuần này',
    goal: 'Share your weekend plans and ask about your friend’s weekend',
    opener: 'It is almost the weekend! Do you have anything fun planned?',
    starters: ['I am planning to catch up with some friends.', 'I just want to sleep in and relax at home.', 'What about you? Any plans?'],
  },
  {
    id: 'rainy-day',
    vi: 'Thời tiết & ngày mưa bất chợt',
    goal: 'Chat about the weather and what you like doing when it rains',
    opener: 'Looks like it might rain again today! Do you like rainy weather or does it mess up your plans?',
    starters: ['I hate getting stuck in traffic when it rains.', 'Actually, I love staying inside with a warm drink.', 'It always rains right when I leave work.'],
  },
  {
    id: 'commute',
    vi: 'Đi làm / đi học mỗi ngày',
    goal: 'Talk about how you commute and how long it takes',
    opener: 'How long does it usually take you to get to school or work?',
    starters: ['It takes me about twenty minutes by motorbike.', 'Rush hour traffic can be pretty crazy.', 'I usually listen to music or podcasts on the way.'],
  },
  {
    id: 'favorite-movie',
    vi: 'Bộ phim hoặc series mới xem gần đây',
    goal: 'Tell a friend about a movie or show you watched recently',
    opener: 'I need something new to watch tonight. Have you seen any good movies or shows lately?',
    starters: ['I just finished a really good comedy series.', 'I am really into action movies these days.', 'What kind of movies do you usually watch?'],
  },
  {
    id: 'travel-dream',
    vi: 'Chuyến du lịch muốn đi sắp tới',
    goal: 'Talk about a place you would love to visit and why',
    opener: 'If you could take a short trip next month, where would you love to go?',
    starters: ['I would love to visit Da Lat for the cool weather.', 'I have always wanted to travel to Japan.', 'I prefer the beach over the mountains.'],
  },
  {
    id: 'cooking-home',
    vi: 'Tự nấu ăn hay đặt đồ giao tận nơi',
    goal: 'Compare cooking at home with ordering food delivery',
    opener: 'Do you cook at home much, or do you mostly order food?',
    starters: ['I try to cook on weekends when I have time.', 'During the week, food delivery saves me so much time.', 'I can make a few simple dishes like fried rice.'],
  },
  {
    id: 'music-mood',
    vi: 'Nhạc hay nghe khi làm việc hoặc thư giãn',
    goal: 'Share what music you listen to in different moods',
    opener: 'What kind of music do you usually put on when you want to relax or focus?',
    starters: ['I usually listen to lo-fi beats while studying.', 'I like pop songs when I need some energy.', 'Do you have a favorite artist right now?'],
  },
  {
    id: 'phone-apps',
    vi: 'Ứng dụng dùng nhiều nhất trên điện thoại',
    goal: 'Talk about the apps you use every day on your phone',
    opener: 'Be honest—which app on your phone do you spend the most time on?',
    starters: ['Probably YouTube, I watch videos during lunch.', 'I use messaging apps all day to talk to friends.', 'I am trying to cut down on screen time.'],
  },
  {
    id: 'exercise',
    vi: 'Tập thể dục & giữ sức khỏe',
    goal: 'Talk about how you stay active during a busy week',
    opener: 'Have you been working out or playing any sports lately?',
    starters: ['I try to go for a walk every evening.', 'I play badminton with my friends twice a week.', 'It is hard to stay consistent when I am busy.'],
  },
  {
    id: 'hometown',
    vi: 'Giới thiệu quê hương hoặc nơi đang sống',
    goal: 'Describe your hometown or the city where you live now',
    opener: 'Tell me a little about the city you live in. What do you like most about it?',
    starters: ['The food is amazing and very affordable.', 'People here are really friendly and helpful.', 'It is lively at night, especially around the center.'],
  },
  {
    id: 'online-shopping',
    vi: 'Mua sắm online & săn sale',
    goal: 'Chat about online shopping habits and a recent purchase',
    opener: 'Have you bought anything fun online recently?',
    starters: ['I just ordered a new pair of headphones.', 'I always read the reviews before buying anything.', 'Sometimes I buy things I do not really need during sales.'],
  },
  {
    id: 'learning-english',
    vi: 'Lý do học tiếng Anh & cách luyện tập',
    goal: 'Explain why you are practicing English and what feels hardest',
    opener: 'It is awesome that you are practicing English! What made you want to improve your speaking?',
    starters: ['I want to feel more confident speaking at work.', 'Listening to fast native speakers is the hardest part.', 'I try to practice for fifteen minutes every day.'],
  },
  {
    id: 'late-night',
    vi: 'Cú đêm hay người dậy sớm',
    goal: 'Talk about whether you are a morning person or a night owl',
    opener: 'Are you more of an early bird or a night owl?',
    starters: ['Definitely a night owl—I focus better late at night.', 'I try to sleep before eleven, but it is tough.', 'I feel much better when I wake up early.'],
  },
  {
    id: 'best-friend',
    vi: 'Gặp gỡ bạn thân cuối ngày',
    goal: 'Talk about what you and your close friends like doing together',
    opener: 'When you hang out with your closest friends, what do you guys usually do?',
    starters: ['We usually grab milk tea and talk for hours.', 'Sometimes we go to a new restaurant together.', 'We have known each other since high school.'],
  },
  {
    id: 'work-study',
    vi: 'Một ngày bận rộn ở trường / công ty',
    goal: 'Share how your week has been going at work or school',
    opener: 'How has your week been so far? Busy or pretty chill?',
    starters: ['Pretty busy—I have a big deadline coming up.', 'Not too bad, things are finally slowing down.', 'I am looking forward to taking a break soon.'],
  },
  {
    id: 'pets',
    vi: 'Thú cưng: chó, mèo hay không nuôi',
    goal: 'Chat about pets you have or would like to have',
    opener: 'Are you a dog person or a cat person?',
    starters: ['I love cats because they are chill and cute.', 'I would love to get a dog someday.', 'I do not have a pet right now, my place is too small.'],
  },
  {
    id: 'saving-money',
    vi: 'Tiết kiệm tiền & chi tiêu hằng tháng',
    goal: 'Talk about something you are saving up for or how you budget',
    opener: 'Are you saving up for anything exciting at the moment?',
    starters: ['I am saving up for a trip later this year.', 'I am trying to spend less on coffee and snacks.', 'It is hard to save when there are so many good restaurants.'],
  },
  {
    id: 'small-win',
    vi: 'Một niềm vui nhỏ trong tuần này',
    goal: 'Share one small good thing that happened to you recently',
    opener: 'Tell me one good thing—even something small—that happened to you this week!',
    starters: ['I finally finished a project I was stressed about.', 'I tried a new cafe and the coffee was great.', 'I caught up with an old friend I had not seen in a while.'],
  },
]

export function getTopicOfTheDay(dayStr = today()): FreeTopic {
  let hash = 0
  for (let i = 0; i < dayStr.length; i++) {
    hash = (hash * 31 + dayStr.charCodeAt(i)) >>> 0
  }
  return FREE_TOPICS[hash % FREE_TOPICS.length]
}
