import type { PatternLessonSeed } from "./types";

// Pallo! Lv.1 "Everyday English", 18과 Stage Fright (book pages 108–110).
// English and Korean are copied from the book; Uzbek translations and the
// pattern explanations (Korean + Uzbek) are written for this app.
const K = "B1L18";

export const lv1lesson18: PatternLessonSeed = {
  level: 1,
  lessonNumber: 18,
  format: "pattern",
  title: "Stage Fright",
  titleKo: "무대 공포증",
  titleUz: "Sahna qo'rquvi",
  pattern: {
    subtitle: "Aiden opens up about playing guitar in front of crowds",
    subtitleKo: "Aiden이 많은 사람 앞에서 기타를 연주하는 것에 대해 털어놓아요",
    subtitleUz: "Aiden ko'pchilik oldida gitara chalish haqida ochiq gapiradi",

    iceBreaking: [
      {
        key: `${K}-IB1`,
        question: "What was one good thing about today?",
        meaningKo: "오늘 있었던 좋은 일 하나는 뭐였어요?",
        meaningUz: "Bugun bo'lgan bitta yaxshi narsa nima edi?",
      },
      {
        key: `${K}-IB2`,
        question: "What is something you do well?",
        meaningKo: "당신이 잘하는 건 뭐예요?",
        meaningUz: "Siz nimani yaxshi qilasiz?",
      },
    ],

    patterns: [
      {
        key: `${K}-PT1`,
        formula: "You're good at + 명사·동사-ing",
        formulaUz: "You're good at + ot / fe'l-ing",
        meaningKo: "~을/를 잘하세요",
        meaningUz: "Siz ...ni yaxshi qilasiz / ...ga ustasiz",
        explanationKo:
          "상대방을 칭찬할 때 써요. at 뒤에는 명사(drawing, English)나 동사-ing(playing, cooking)가 와요. 동사원형(play)은 올 수 없어요. You're는 You are의 줄임말이에요. 주어를 바꿔 I'm / She's / He's good at…으로도 말할 수 있어요. 부정은 You're not good at…, 질문은 Are you good at…? / What are you good at? 이에요.",
        explanationUz:
          "Birovni maqtash, u nimani yaxshi qilishini aytish uchun ishlatiladi. \"at\" dan keyin ot (drawing, English) yoki fe'lning -ing shakli (playing, cooking) keladi — oddiy fe'l (play) qo'yilmaydi. You're = You are. Egani almashtirib ham aytish mumkin: I'm good at… (men…), She's good at… (u qiz…), He's good at… (u yigit…). Inkor: You're not good at… So'roq: Are you good at…? yoki What are you good at? (Nimani yaxshi qilasiz?)",
        tipKo: "You're good at play the guitar. ✗ → You're good at playing the guitar. ✓",
        tipUz: "Xato: You're good at play the guitar. ✗  To'g'ri: You're good at playing the guitar. ✓",
        examples: [
          { key: `${K}-PT1E1`, english: "You're good at drawing.", answers: [], korean: "그림을 잘 그리시네요.", uzbek: "Siz rasmni yaxshi chizasiz." },
          { key: `${K}-PT1E2`, english: "You're good at finding good restaurants.", answers: [], korean: "맛집을 잘 찾으시네요.", uzbek: "Siz yaxshi restoranlarni topishga ustasiz." },
          { key: `${K}-PT1E3`, english: "You're good at cheering people up.", answers: [], korean: "사람들의 기분을 잘 풀어 주시네요.", uzbek: "Siz odamlarning kayfiyatini ko'tarishni yaxshi bilasiz." },
          { key: `${K}-PT1E4`, english: "You're good at organizing your room.", answers: [], korean: "방 정리를 잘하시네요.", uzbek: "Siz xonangizni yaxshi tartibga keltirasiz." },
          { key: `${K}-PT1E5`, english: "You're good at coming up with ideas.", answers: [], korean: "아이디어를 잘 내시네요.", uzbek: "Siz g'oyalarni yaxshi o'ylab topasiz." },
        ],
      },
      {
        key: `${K}-PT2`,
        formula: "It's easy / hard to + 동사",
        formulaUz: "It's easy / hard to + fe'l",
        meaningKo: "~하기 쉬워요 / 어려워요",
        meaningUz: "...ish oson / qiyin",
        explanationKo:
          "어떤 일이 쉽거나 어렵다고 말할 때 써요. to 뒤에는 동사원형이 와요 (to get, to say). It은 형식상 주어라서 해석하지 않아요. easy / hard 대신 difficult, fun, important 같은 형용사도 쓸 수 있어요. 부정은 It's not easy to…, 질문은 Is it hard to…?, 과거는 It was hard to… 예요. 누구에게 어려운지는 for me를 넣어 It's hard for me to say no.처럼 말해요.",
        explanationUz:
          "Biror ishni qilish oson yoki qiyin ekanini aytadi. \"to\" dan keyin fe'lning oddiy (lug'at) shakli keladi: to get, to say, to play. It's = It is. Bu yerdagi \"It\" — shunchaki gap egasi, o'zbekchaga tarjima qilinmaydi. easy / hard o'rniga boshqa sifatlar ham qo'yiladi: difficult (qiyin), fun (qiziqarli), important (muhim). Inkor: It's not easy to… So'roq: Is it hard to…? O'tgan zamon: It was hard to… Kimga qiyinligini aytish: It's hard for me to say no. (Men uchun \"yo'q\" deyish qiyin.)",
        tipKo: "It's hard to saying no. ✗ → It's hard to say no. ✓ (to 뒤에는 동사원형)",
        tipUz: "Xato: It's hard to saying no. ✗  To'g'ri: It's hard to say no. ✓ (\"to\" dan keyin -ing emas, oddiy fe'l)",
        examples: [
          { key: `${K}-PT2E1`, english: "It's easy to get lost here.", answers: [], korean: "여기서는 길을 잃기 쉬워요.", uzbek: "Bu yerda adashib qolish oson." },
          { key: `${K}-PT2E2`, english: "It's easy to edit short videos.", answers: [], korean: "짧은 영상을 편집하기 쉬워요.", uzbek: "Qisqa videolarni tahrirlash oson." },
          { key: `${K}-PT2E3`, english: "It's easy to get distracted.", answers: [], korean: "쉽게 집중력이 흐트러져요.", uzbek: "Chalg'ib qolish oson." },
          { key: `${K}-PT2E4`, english: "It's hard to say no.", answers: [], korean: "거절하기 어려워요.", uzbek: "\"Yo'q\" deyish qiyin." },
          { key: `${K}-PT2E5`, english: "It's hard to tell the difference.", answers: [], korean: "차이를 구별하기 어려워요.", uzbek: "Farqini ajratish qiyin." },
        ],
      },
      {
        key: `${K}-PT3`,
        formula: "When I + 동사, 문장",
        formulaUz: "When I + fe'l, gap",
        meaningKo: "~할 때는 …해요",
        meaningUz: "...ganimda, ... qilaman",
        explanationKo:
          "어떤 상황일 때 무엇을 하는지 말할 때 써요. When I + 동사(언제) 뒤에 쉼표를 찍고, 무엇을 하는지 말해요. 습관을 말할 때는 두 부분 모두 현재형을 써요. 순서를 바꿔 I drink water when I wake up.처럼 말할 수도 있는데, 이때는 쉼표를 쓰지 않아요. 주어를 바꿔 When she…, When my friends…처럼 쓸 수도 있어요.",
        explanationUz:
          "Biror holat yuz berganda nima qilishingizni aytadi. Gap ikki qismdan iborat: \"When I + fe'l\" (qachon?) — vergul — keyin asosiy gap (nima qilasiz?). Odatlar haqida gapirganda ikkala qism ham hozirgi zamonda bo'ladi: When I wake up, I drink water. (Uyg'onganimda suv ichaman.) Qismlarning o'rnini almashtirsa ham bo'ladi, unda vergul qo'yilmaydi: I drink water when I wake up. Egani ham almashtirish mumkin: When she…, When my friends…",
        tipKo: "When 절에는 will을 쓰지 않아요: When I will get home ✗ → When I get home ✓",
        tipUz: "\"When\" li qismda will ishlatilmaydi: When I will get home ✗  →  When I get home ✓",
        examples: [
          { key: `${K}-PT3E1`, english: "When I wake up, I drink water.", answers: [], korean: "일어나면 물을 마셔요.", uzbek: "Uyg'onganimda suv ichaman." },
          { key: `${K}-PT3E2`, english: "When I get home, I take a shower.", answers: [], korean: "집에 오면 샤워해요.", uzbek: "Uyga kelganimda dush qabul qilaman." },
          { key: `${K}-PT3E3`, english: "When I feel stressed, I go for a walk.", answers: [], korean: "스트레스를 받으면 산책해요.", uzbek: "Asabim buzilganda sayrga chiqaman." },
          { key: `${K}-PT3E4`, english: "When I take photos, I use natural light.", answers: [], korean: "사진을 찍을 때는 자연광을 이용해요.", uzbek: "Suratga olganimda tabiiy yorug'likdan foydalanaman." },
          { key: `${K}-PT3E5`, english: "When I'm running late, I skip breakfast.", answers: [], korean: "늦을 것 같으면 아침을 걸러요.", uzbek: "Kechikayotgan bo'lsam, nonushtani o'tkazib yuboraman." },
        ],
      },
    ],

    dialogueSpeakers: ["Sonya", "Aiden"],
    dialogue: [
      { key: `${K}-D1`, speaker: "Sonya", english: "Wow, Aiden, you're good at playing the guitar.", korean: "와, Aiden, 너 기타 정말 잘 치는구나.", uzbek: "Voy, Aiden, sen gitarani zo'r chalar ekansan.", highlights: ["you're good at"] },
      { key: `${K}-D2`, speaker: "Aiden", english: "Thanks. I've been practicing almost every day.", korean: "고마워. 거의 매일 연습하고 있어.", uzbek: "Rahmat. Deyarli har kuni mashq qilib kelyapman.", highlights: ["I've been"] },
      { key: `${K}-D3`, speaker: "Sonya", english: "Really? How often do you perform on stage?", korean: "정말? 무대에는 얼마나 자주 서?", uzbek: "Rostdanmi? Sahnaga qanchalik tez-tez chiqasan?", highlights: ["How often do you"] },
      { key: `${K}-D4`, speaker: "Aiden", english: "Not very often. It's still hard to play in front of a big crowd.", korean: "자주는 아니야. 아직도 많은 사람 앞에서 연주하는 건 어려워.", uzbek: "Unchalik tez-tez emas. Ko'pchilik oldida chalish hali ham qiyin.", highlights: ["It's", "hard to"] },
      { key: `${K}-D5`, speaker: "Sonya", english: "I understand. That's why you look nervous.", korean: "이해해. 그래서 긴장돼 보이는구나.", uzbek: "Tushunaman. Shuning uchun hayajonlangan ko'rinasan.", highlights: ["That's why"] },
      { key: `${K}-D6`, speaker: "Aiden", english: "A little. When I feel nervous, I look at my band members.", korean: "조금. 긴장될 때는 밴드 멤버들을 봐.", uzbek: "Biroz. Hayajonlanganimda guruhdoshlarimga qarayman.", highlights: ["When I"] },
      { key: `${K}-D7`, speaker: "Sonya", english: "That's a good tip. By the way, how do you remember all those songs?", korean: "좋은 방법이네. 그런데 그 많은 곡들을 어떻게 다 외워?", uzbek: "Yaxshi usul ekan. Aytgancha, shuncha qo'shiqni qanday yodda saqlaysan?", highlights: [] },
      { key: `${K}-D8`, speaker: "Aiden", english: "Haha. It's easy to remember them after a lot of practice.", korean: "하하. 많이 연습하면 외우기 쉬워.", uzbek: "Haha. Ko'p mashq qilgandan keyin ularni eslab qolish oson.", highlights: ["It's easy to"] },
    ],
    dialogueOpenLine: "Sonya",

    advanced: [
      {
        key: `${K}-AG1`,
        patternKey: `${K}-PT1`,
        items: [
          { key: `${K}-A1`, english: "What are you good at besides English?", korean: "영어 말고 또 어떤 걸 잘하세요?", uzbek: "Ingliz tilidan tashqari yana nimani yaxshi qilasiz?" },
          { key: `${K}-A2`, english: "She's good at remembering faces.", korean: "그녀는 사람들 얼굴을 잘 기억해요.", uzbek: "U odamlarning yuzini yaxshi eslab qoladi." },
          { key: `${K}-A3`, english: "He's not that good at giving directions.", korean: "그는 길을 잘 설명하는 편은 아니에요.", uzbek: "U yo'l tushuntirishga unchalik usta emas." },
          { key: `${K}-A4`, english: "I'm pretty good at finding cheap flights.", korean: "저는 저렴한 항공권을 꽤 잘 찾는 편이에요.", uzbek: "Men arzon aviachiptalarni ancha yaxshi topaman." },
        ],
      },
      {
        key: `${K}-AG2`,
        patternKey: `${K}-PT2`,
        items: [
          { key: `${K}-A5`, english: "Was it hard to find this place?", korean: "여기 찾아오기 어려웠어요?", uzbek: "Bu joyni topish qiyin bo'ldimi?" },
          { key: `${K}-A6`, english: "It's not easy to stay positive.", korean: "긍정적인 마음을 유지하기가 쉽지 않아요.", uzbek: "Ijobiy kayfiyatda qolish oson emas." },
          { key: `${K}-A7`, english: "It's easier to study in the morning.", korean: "아침에 공부하는 게 더 쉬워요.", uzbek: "Ertalab o'qish osonroq." },
          { key: `${K}-A8`, english: "Why is it so hard to wrap gifts?", korean: "선물 포장은 왜 이렇게 어려워요?", uzbek: "Sovg'a o'rash nega buncha qiyin?" },
        ],
      },
      {
        key: `${K}-AG3`,
        patternKey: `${K}-PT3`,
        items: [
          { key: `${K}-A9`, english: "When I first started, I made a lot of mistakes.", korean: "처음 시작했을 때는 실수를 많이 했어요.", uzbek: "Endi boshlaganimda ko'p xato qilganman." },
          { key: `${K}-A10`, english: "When my friends need advice, they call me.", korean: "친구들은 조언이 필요할 때 저한테 전화해요.", uzbek: "Do'stlarimga maslahat kerak bo'lsa, menga qo'ng'iroq qilishadi." },
          { key: `${K}-A11`, english: "What do you do when you can't focus?", korean: "집중이 안 될 때는 뭐 하세요?", uzbek: "Diqqatingizni jamlay olmaganingizda nima qilasiz?" },
          { key: `${K}-A12`, english: "I don't give up when something is hard.", korean: "뭔가 어려워도 포기하지 않아요.", uzbek: "Biror narsa qiyin bo'lsa ham, taslim bo'lmayman." },
        ],
      },
    ],

    activity: {
      title: "Get Ready to Talk!",
      situationEn: "Four people are showing their club activities at an outdoor club fair. They want visitors to join their clubs.",
      situationKo: "네 사람이 야외 동아리 박람회에서 각자의 동아리 활동을 보여주고 있습니다. 그들은 방문객들이 동아리에 가입하기를 바라고 있습니다.",
      situationUz:
        "To'rt kishi ochiq havodagi to'garaklar yarmarkasida o'z to'garaklarining faoliyatini ko'rsatmoqda. Ular mehmonlar o'z to'garaklariga qo'shilishini xohlashadi.",
      wordBank: [
        { key: `${K}-WB1`, sentence: "You're good at archery. How often do you practice?", term: "archery", meaningKo: "양궁", meaningUz: "kamondan otish", sentenceKo: "양궁을 잘하네. 얼마나 자주 연습해?", sentenceUz: "Sen kamondan otishni yaxshi bilasan. Qanchalik tez-tez mashq qilasan?" },
        { key: `${K}-WB2`, sentence: "How did you do that magic trick?", term: "magic trick", meaningKo: "마술", meaningUz: "fokus (sehrgarlik)", sentenceKo: "그 마술은 어떻게 한 거야?", sentenceUz: "Bu fokusni qanday qilding?" },
        { key: `${K}-WB3`, sentence: "When I shape the cookies, I try to make them even in size.", term: "even", meaningKo: "똑같이", meaningUz: "bir xil, teng", sentenceKo: "쿠키 모양을 만들 때 크기를 똑같이 하려고 해.", sentenceUz: "Pechenyelarga shakl berayotganimda, ularni bir xil kattalikda qilishga harakat qilaman." },
        { key: `${K}-WB4`, sentence: "When I use shading, my drawings look more realistic.", term: "shading", meaningKo: "명암", meaningUz: "soya berish", sentenceKo: "명암을 넣으면 그림이 더 사실적으로 보여.", sentenceUz: "Soya bersam, rasmlarim haqiqiyroq ko'rinadi." },
        { key: `${K}-WB5`, sentence: "It's hard to keep the bow steady.", term: "keep the bow steady", meaningKo: "흔들리지 않게 잡는", meaningUz: "kamonni qimirlatmay ushlab turish", sentenceKo: "활을 흔들리지 않게 잡는 건 어려워.", sentenceUz: "Kamonni qimirlatmay ushlab turish qiyin." },
        { key: `${K}-WB6`, sentence: "It's not easy to shuffle cards that fast.", term: "shuffle", meaningKo: "섞는", meaningUz: "aralashtirish", sentenceKo: "그렇게 빨리 카드를 섞는 건 쉽지 않아.", sentenceUz: "Kartalarni bunchalik tez aralashtirish oson emas." },
        { key: `${K}-WB7`, sentence: "This caricature looks just like him!", term: "caricature", meaningKo: "캐리커처", meaningUz: "karikatura (sharj)", sentenceKo: "이 캐리커처 정말 그 사람을 닮았어!", sentenceUz: "Bu karikatura xuddi uning o'zi!" },
        { key: `${K}-WB8`, sentence: "It's hard to aim at a small target.", term: "aim", meaningKo: "겨누는", meaningUz: "mo'ljalga olish", sentenceKo: "작은 과녁을 겨누는 건 어려워.", sentenceUz: "Kichik nishonni mo'ljalga olish qiyin." },
        { key: `${K}-WB9`, sentence: "When I use fresh ingredients, the cookies taste better.", term: "ingredients", meaningKo: "재료", meaningUz: "masalliqlar", sentenceKo: "신선한 재료를 쓰면 쿠키가 더 맛있어.", sentenceUz: "Yangi masalliqlardan foydalansam, pechenyelar mazaliroq chiqadi." },
        { key: `${K}-WB10`, sentence: "Can you show me how you do that?", term: "show me how", meaningKo: "보여", meaningUz: "qanday qilishni ko'rsatib bermoq", sentenceKo: "어떻게 하는지 보여 줄래?", sentenceUz: "Buni qanday qilishingni ko'rsatib bera olasanmi?" },
      ],
      expressions: [
        {
          label: "5과 Expression 1",
          formula: "How often do you + 동사?",
          meaningKo: "얼마나 자주 ~해?",
          meaningUz: "Qanchalik tez-tez ...asan?",
          example: "How often do you cook for your family?",
          exampleKo: "가족을 위해 얼마나 자주 요리해?",
          exampleUz: "Oilang uchun qanchalik tez-tez ovqat pishirasan?",
        },
        {
          label: "9과 Expression 2",
          formula: "I've been + 동사-ing",
          meaningKo: "계속 ~해 오고 있어",
          meaningUz: "...ib kelyapman (hali davom etyapti)",
          example: "I've been practicing chess lately.",
          exampleKo: "요즘 체스를 계속 연습하고 있어.",
          exampleUz: "Oxirgi paytlarda shaxmatni mashq qilib kelyapman.",
        },
        {
          label: "10과 Expression 3",
          formula: "I'm getting / It's getting + 형용사",
          meaningKo: "점점 ~해지고 있어",
          meaningUz: "borgan sari ...lashyapti",
          example: "I'm getting better at speaking in front of people.",
          exampleKo: "사람들 앞에서 말하는 게 점점 나아지고 있어.",
          exampleUz: "Odamlar oldida gapirishim borgan sari yaxshilanyapti.",
        },
      ],
    },

    // ACTIVITY 02 (book page 112). "Complete Your Paragraph" is personal in the
    // book; the app uses one model story (a photographer) so every blank has
    // one right answer. Options differ in grammar only and never repeat
    // between blanks.
    paragraph: {
      title: "My Surprisingly Useful Skill",
      instructionEn:
        "Think about something you are good at. Choose one skill that can help other people. Write short keywords in \"My Story.\" Answer your partner's questions in complete sentences. Then ask your partner the questions and write keywords from their answers in \"Partner's Story.\"",
      instructionKo:
        "자신이 잘하는 것을 생각해 보세요. 다른 사람에게 도움이 될 수 있는 능력 하나를 고르세요. \"My Story\"에 답을 짧은 키워드로 적으세요. 파트너의 질문에 문장으로 대답하세요. 그런 다음 파트너에게 질문하고, 답변의 핵심 키워드를 \"Partner's Story\"에 적으세요.",
      instructionUz:
        "O'zingiz yaxshi biladigan narsa haqida o'ylang. Boshqalarga yordam bera oladigan bitta mahoratni tanlang. \"My Story\" ga qisqa kalit so'zlar yozing. Sherigingizning savollariga to'liq gaplar bilan javob bering. Keyin sherigingizga shu savollarni bering va javoblaridagi kalit so'zlarni \"Partner's Story\" ga yozing.",
      skills: [
        { english: "Taking good photos", korean: "사진 잘 찍기", uzbek: "Yaxshi suratga olish" },
        { english: "Fixing computer problems", korean: "컴퓨터 문제 해결하기", uzbek: "Kompyuter muammolarini tuzatish" },
        { english: "Explaining things clearly", korean: "쉽게 설명하기", uzbek: "Narsalarni tushunarli tushuntirish" },
        { english: "Organizing schedules", korean: "일정 정리하기", uzbek: "Ish rejasini tartibga solish" },
        { english: "Finding my way around", korean: "길 잘 찾기", uzbek: "Yo'lni oson topish" },
        { english: "Your own useful skill", korean: "나만의 유용한 능력", uzbek: "O'zingizning foydali mahoratingiz" },
      ],
      questions: [
        { key: `${K}-PQ1`, question: "What are you good at?", korean: "무엇을 잘하나요?", uzbek: "Nimani yaxshi qilasiz?" },
        { key: `${K}-PQ2`, question: "Were you good at it from the beginning?", korean: "처음부터 잘했나요?", uzbek: "Boshidanoq yaxshi qilarmidingiz?" },
        { key: `${K}-PQ3`, question: "How did you get good at it?", korean: "어떻게 잘하게 되었나요?", uzbek: "Bunga qanday qilib usta bo'lib qoldingiz?" },
        { key: `${K}-PQ4`, question: "What is harder than it looks?", korean: "보기보다 어려운 점은 무엇인가요?", uzbek: "Ko'rinishidan ko'ra nimasi qiyinroq?" },
        { key: `${K}-PQ5`, question: "When and where do people ask for your help?", korean: "사람들은 언제, 어디에서 도움을 요청하나요?", uzbek: "Odamlar qachon va qayerda sizdan yordam so'rashadi?" },
        { key: `${K}-PQ6`, question: "How do people compliment you?", korean: "사람들은 어떻게 칭찬해 주나요?", uzbek: "Odamlar sizni qanday maqtashadi?" },
      ],
      text:
        "I'm good at {{1}}. {{2}} I'm still getting better.\nI've been {{3}} for {{4}}. That's why I'm good at it now.\nIt's hard to {{5}}. People ask me for help {{6}}\nwhen I {{7}}. They say, \"You're good at {{8}}.\"",
      textKo:
        "저는 사진을 잘 찍어요. 아니요, 처음부터 잘하지는 않았어요. 아직도 나아지고 있어요. 3년 동안 연습해 왔어요. 그래서 지금은 잘해요. 밤에 사진 찍기는 어려워요. 제가 카메라를 가져가면 사람들은 생일 파티에서 저에게 도움을 요청해요. 사람들은 \"행복한 순간을 정말 잘 담으시네요\"라고 말해요.",
      textUz:
        "Men yaxshi suratga olishni bilaman. Yo'q, boshida unchalik yaxshi emas edim, hali ham o'rganib boryapman. Uch yildan beri mashq qilib kelyapman, shuning uchun hozir buni yaxshi qilaman. Kechasi suratga olish qiyin. Kamerani olib borganimda, odamlar tug'ilgan kun bazmlarida mendan yordam so'rashadi. Ular: \"Sen baxtli lahzalarni zo'r tushirasan\", deyishadi.",
      blanks: [
        {
          key: `${K}-PB1`,
          answer: "taking good photos",
          options: ["take good photos", "taking good photos", "took good photos", "to take good photos"],
          hintKo: "good at 뒤에는 동사-ing가 와요: good at taking.",
          hintUz: "\"good at\" dan keyin fe'lning -ing shakli keladi: good at taking.",
        },
        {
          key: `${K}-PB2`,
          answer: "No, I wasn't.",
          options: ["No, I didn't.", "No, I'm not.", "No, I wasn't.", "No, I don't."],
          hintKo: "Were you…?로 물었으니 was로 대답해요. 뒤의 I'm still getting better.와도 어울려요.",
          hintUz: "Savol \"Were you…?\" — shuning uchun javob ham \"was\" bilan: No, I wasn't. Keyingi \"I'm still getting better\" ham shunga mos.",
        },
        {
          key: `${K}-PB3`,
          answer: "practicing",
          options: ["practice", "practiced", "to practice", "practicing"],
          hintKo: "I've been 뒤에는 동사-ing: I've been practicing (계속 연습해 왔어요).",
          hintUz: "\"I've been\" dan keyin fe'l-ing keladi: I've been practicing (mashq qilib kelyapman).",
        },
        {
          key: `${K}-PB4`,
          answer: "three years",
          options: ["three years ago", "three years", "since three years", "during three years"],
          hintKo: "for 뒤에는 기간이 와요: for three years. ago와 since는 여기에 맞지 않아요.",
          hintUz: "\"for\" dan keyin davomiylik keladi: for three years. \"ago\" va \"since\" bu yerga to'g'ri kelmaydi.",
        },
        {
          key: `${K}-PB5`,
          answer: "take photos at night",
          options: ["taking photos at night", "takes photos at night", "take photos at night", "took photos at night"],
          hintKo: "It's hard to 뒤에는 동사원형: to take.",
          hintUz: "\"It's hard to\" dan keyin fe'lning oddiy shakli keladi: to take.",
        },
        {
          key: `${K}-PB6`,
          answer: "at birthday parties",
          options: ["in birthday parties", "on birthday parties", "to birthday parties", "at birthday parties"],
          hintKo: "행사에는 at을 써요: at birthday parties, at weddings.",
          hintUz: "Tadbirlar uchun \"at\" ishlatiladi: at birthday parties, at weddings.",
        },
        {
          key: `${K}-PB7`,
          answer: "bring my camera",
          options: ["bring my camera", "bringing my camera", "will bring my camera", "brought my camera"],
          hintKo: "When I 뒤에는 현재형을 써요. will은 쓰지 않아요.",
          hintUz: "\"when I\" dan keyin hozirgi zamon keladi: when I bring. \"will\" ishlatilmaydi.",
        },
        {
          key: `${K}-PB8`,
          answer: "capturing happy moments",
          options: ["to capture happy moments", "captured happy moments", "capturing happy moments", "capture happy moments"],
          hintKo: "You're good at 뒤에도 동사-ing: good at capturing.",
          hintUz: "\"You're good at\" dan keyin ham -ing: good at capturing.",
        },
      ],
    },
  },
};
