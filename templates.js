/* نماذج التلخيص من البرنامج الأصلي (بالعربية). مولّد تلقائياً. */
const TEMPLATES = [
 {
  "id": "book-chapters",
  "type": "books",
  "also": [],
  "name": "تلخيص كتاب بالفصول",
  "desc": "لكل فصل أفكاره، ولكل فكرة شرح واقتباسات وفوائد.",
  "units": [
   "فصل",
   "فكرة"
  ],
  "cols": [
   {
    "title": "الصفحات",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 100
   },
   {
    "title": "الفصل",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 200
   },
   {
    "title": "الأفكار الرئيسية",
    "level": "event",
    "width": 340
   },
   {
    "title": "الشرح والتفاصيل",
    "level": "row",
    "width": 380
   },
   {
    "title": "الاقتباسات",
    "level": "row",
    "color": "#fff7d6",
    "width": 280
   },
   {
    "title": "الفوائد",
    "level": "row",
    "color": "#fdeee6",
    "width": 240
   }
  ],
  "seed": []
 },
 {
  "id": "book-history",
  "type": "books",
  "also": [],
  "name": "كتاب تاريخ أو سيرة",
  "desc": "خط زمني: التاريخ، المرحلة، الأحداث، الملاحظات، المصادر، المعاني المستفادة.",
  "units": [
   "مرحلة",
   "حدث"
  ],
  "cols": [
   {
    "title": "التاريخ",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 110
   },
   {
    "title": "المرحلة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 190
   },
   {
    "title": "الأحداث",
    "level": "event",
    "width": 380
   },
   {
    "title": "ملاحظات",
    "level": "row",
    "width": 380
   },
   {
    "title": "المصادر",
    "level": "row",
    "width": 230
   },
   {
    "title": "المعاني المستفادة",
    "level": "row",
    "color": "#fdeee6",
    "width": 240
   }
  ],
  "seed": []
 },
 {
  "id": "book-issues",
  "type": "books",
  "also": [],
  "name": "كتاب مسائل وأفكار",
  "desc": "لكل باب مسائله، ولكل مسألة الأقوال والأدلة والترجيح.",
  "units": [
   "باب",
   "مسألة"
  ],
  "cols": [
   {
    "title": "الصفحات",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 100
   },
   {
    "title": "الباب",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 190
   },
   {
    "title": "المسألة",
    "level": "event",
    "width": 320
   },
   {
    "title": "الأقوال والآراء",
    "level": "row",
    "width": 340
   },
   {
    "title": "الأدلة",
    "level": "row",
    "width": 300
   },
   {
    "title": "الترجيح والفوائد",
    "level": "row",
    "color": "#fdeee6",
    "width": 260
   }
  ],
  "seed": []
 },
 {
  "id": "book-bio",
  "type": "books",
  "also": [],
  "name": "كتاب سيرة شخصية",
  "desc": "لكتب التراجم والسير: مراحل حياة الشخص وأحداثها وصفاته والدروس، مع الصفحات.",
  "units": [
   "مرحلة",
   "حدث"
  ],
  "cols": [
   {
    "title": "التاريخ",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 110
   },
   {
    "title": "مرحلة الحياة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 190
   },
   {
    "title": "الأحداث",
    "level": "event",
    "width": 360
   },
   {
    "title": "الشرح والتفاصيل",
    "level": "row",
    "width": 360
   },
   {
    "title": "المواقف والصفات",
    "level": "row",
    "color": "#fff7d6",
    "width": 260
   },
   {
    "title": "الصفحات",
    "level": "row",
    "width": 110
   },
   {
    "title": "المعاني المستفادة",
    "level": "row",
    "color": "#fdeee6",
    "width": 240
   }
  ],
  "seed": [
   [
    null,
    "النسب والأسرة"
   ],
   [
    null,
    "المولد والنشأة"
   ],
   [
    null,
    "التعليم والتكوين"
   ],
   [
    null,
    "الأعمال والإنجازات"
   ],
   [
    null,
    "المحن والتحديات"
   ],
   [
    null,
    "الصفات والأخلاق"
   ],
   [
    null,
    "الأقوال والمؤلفات"
   ],
   [
    null,
    "الوفاة"
   ],
   [
    null,
    "الأثر والإرث"
   ]
  ]
 },
 {
  "id": "series-lessons",
  "type": "series",
  "also": [],
  "name": "سلسلة دروس ومحاضرات",
  "desc": "لكل حلقة محاورها، ولكل محور ملاحظات ودروس وتوصيات.",
  "units": [
   "حلقة",
   "محور"
  ],
  "cols": [
   {
    "title": "رقم الحلقة",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 90
   },
   {
    "title": "عنوان الحلقة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 230
   },
   {
    "title": "المحاور",
    "level": "event",
    "width": 340
   },
   {
    "title": "ملاحظات",
    "level": "row",
    "width": 380
   },
   {
    "title": "المعاني المستفادة",
    "level": "row",
    "color": "#fdeee6",
    "width": 260
   },
   {
    "title": "التوصيات",
    "level": "row",
    "width": 220
   }
  ],
  "seed": []
 },
 {
  "id": "series-history",
  "type": "series",
  "also": [],
  "name": "سلسلة تاريخية أو سيرة",
  "desc": "التاريخ والمرحلة والحلقة، ثم الأحداث والملاحظات والمصادر.",
  "units": [
   "مرحلة",
   "حدث"
  ],
  "cols": [
   {
    "title": "التاريخ",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 100
   },
   {
    "title": "المرحلة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 190
   },
   {
    "title": "الحلقة",
    "level": "stage",
    "width": 120
   },
   {
    "title": "الأحداث",
    "level": "event",
    "width": 380
   },
   {
    "title": "ملاحظات",
    "level": "row",
    "width": 380
   },
   {
    "title": "المصادر",
    "level": "row",
    "width": 220
   },
   {
    "title": "المعاني المستفادة",
    "level": "row",
    "color": "#fdeee6",
    "width": 240
   }
  ],
  "seed": []
 },
 {
  "id": "series-podcast",
  "type": "series",
  "also": [],
  "name": "بودكاست ولقاءات",
  "desc": "لكل حلقة ضيفها ومحاورها وأبرز الأفكار والاقتباسات.",
  "units": [
   "حلقة",
   "محور"
  ],
  "cols": [
   {
    "title": "رقم الحلقة",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 90
   },
   {
    "title": "الضيف / العنوان",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 220
   },
   {
    "title": "المحور",
    "level": "event",
    "width": 300
   },
   {
    "title": "أبرز الأفكار",
    "level": "row",
    "width": 380
   },
   {
    "title": "الاقتباسات",
    "level": "row",
    "color": "#fff7d6",
    "width": 280
   },
   {
    "title": "مراجع وروابط",
    "level": "row",
    "width": 220
   }
  ],
  "seed": []
 },
 {
  "id": "study-research",
  "type": "studies",
  "also": [],
  "name": "خطة بحث / دراسة علمية",
  "desc": "أقسام البحث جاهزة: المقدمة، الإشكالية، الأسئلة، الأهداف، المنهج، الدراسات السابقة… حتى النتائج والتوصيات.",
  "units": [
   "قسم",
   "نقطة"
  ],
  "cols": [
   {
    "title": "القسم",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 180
   },
   {
    "title": "السؤال الذي ينبغي الإجابة عنه",
    "level": "stage",
    "width": 240
   },
   {
    "title": "المحتوى",
    "level": "event",
    "width": 380
   },
   {
    "title": "الشرح والتفاصيل",
    "level": "row",
    "width": 340
   },
   {
    "title": "مراجع وروابط",
    "level": "row",
    "width": 240
   },
   {
    "title": "ما بقي عليّ",
    "level": "row",
    "color": "#fdeee6",
    "width": 220
   }
  ],
  "seed": [
   [
    "المقدمة",
    "لماذا هذه الدراسة؟ وما أهميتها؟"
   ],
   [
    "الإشكالية",
    "ما المشكلة التي تعالجها الدراسة؟"
   ],
   [
    "الأسئلة",
    "ما الأسئلة التي تريد الإجابة عنها؟"
   ],
   [
    "الأهداف",
    "ما الذي تريد الوصول إليه؟"
   ],
   [
    "الحدود",
    "ما حدود الدراسة الزمانية والمكانية والموضوعية؟"
   ],
   [
    "المصطلحات",
    "ما المصطلحات الأساسية وتعريفاتها؟"
   ],
   [
    "الدراسات السابقة",
    "ماذا كُتب في الموضوع؟ وما الجديد عندك؟"
   ],
   [
    "المنهج",
    "ما المنهج والأدوات المستخدمة؟"
   ],
   [
    "الخطة والفصول",
    "ما أقسام الدراسة وفصولها؟"
   ],
   [
    "النتائج",
    "ما أهم ما توصلت إليه؟"
   ],
   [
    "التوصيات",
    "ما المقترحات والأبحاث المستقبلية؟"
   ]
  ]
 },
 {
  "id": "study-review",
  "type": "studies",
  "also": [],
  "name": "مراجعة الدراسات السابقة",
  "desc": "لكل دراسة: الباحث والسنة، الهدف، المنهج، النتائج، وما تستفيده منها ونقدك لها.",
  "units": [
   "دراسة",
   "نتيجة"
  ],
  "cols": [
   {
    "title": "الدراسة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 220
   },
   {
    "title": "الباحث والسنة",
    "level": "stage",
    "width": 170
   },
   {
    "title": "الهدف",
    "level": "stage",
    "width": 240
   },
   {
    "title": "المنهج",
    "level": "stage",
    "width": 200
   },
   {
    "title": "النتائج",
    "level": "event",
    "width": 320
   },
   {
    "title": "ما أستفيده منها",
    "level": "row",
    "color": "#fdeee6",
    "width": 260
   },
   {
    "title": "ملاحظاتي ونقدي",
    "level": "row",
    "color": "#fff7d6",
    "width": 260
   }
  ],
  "seed": []
 },
 {
  "id": "study-issue",
  "type": "studies",
  "also": [],
  "name": "دراسة مسألة",
  "desc": "لكل مسألة الأقوال، ولكل قول قائله ودليله والمناقشة والراجح والمراجع.",
  "units": [
   "مسألة",
   "قول"
  ],
  "cols": [
   {
    "title": "المسألة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 220
   },
   {
    "title": "القول",
    "level": "event",
    "width": 280
   },
   {
    "title": "القائل",
    "level": "row",
    "width": 170
   },
   {
    "title": "الدليل",
    "level": "row",
    "width": 300
   },
   {
    "title": "المناقشة",
    "level": "row",
    "width": 300
   },
   {
    "title": "الراجح",
    "level": "row",
    "color": "#fdeee6",
    "width": 220
   },
   {
    "title": "مراجع وروابط",
    "level": "row",
    "width": 200
   }
  ],
  "seed": []
 },
 {
  "id": "topic-knowledge",
  "type": "topics",
  "also": [
   "studies"
  ],
  "name": "الجوانب المعرفية للموضوع",
  "desc": "22 جانباً جاهزاً (الماهية، الحدود، النشأة… الواقع والمستقبل)، لكل جانب سؤاله، وتكتب أنت الإجابة والتفصيل والأدلة.",
  "units": [
   "جانب",
   "نقطة"
  ],
  "cols": [
   {
    "title": "الجانب المعرفي",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 170
   },
   {
    "title": "السؤال الذي ينبغي الإجابة عنه",
    "level": "stage",
    "width": 240
   },
   {
    "title": "الإجابة",
    "level": "event",
    "width": 380
   },
   {
    "title": "الشرح والتفاصيل",
    "level": "row",
    "width": 360
   },
   {
    "title": "الأدلة والشواهد",
    "level": "row",
    "color": "#fff7d6",
    "width": 280
   },
   {
    "title": "المصادر",
    "level": "row",
    "width": 220
   }
  ],
  "seed": [
   [
    "الماهية",
    "ما هو؟ وما حقيقته؟"
   ],
   [
    "الحدود",
    "ما الذي يدخل فيه، وما الذي يخرج عنه؟"
   ],
   [
    "النشأة",
    "كيف نشأ؟ ولماذا؟ ومتى؟"
   ],
   [
    "التاريخ",
    "كيف تطوّر وتغيّر عبر الزمن؟"
   ],
   [
    "الموضوع",
    "ما الذي يدرسه أو يتناوله؟"
   ],
   [
    "الغاية",
    "ما الهدف منه؟ وما الحاجة إليه؟"
   ],
   [
    "الأصول",
    "على أي مقدمات ومسلّمات يقوم؟"
   ],
   [
    "المصادر",
    "من أين تُستمد المعرفة فيه؟"
   ],
   [
    "المصطلحات",
    "ما مفاهيمه الأساسية ودلالاتها الدقيقة؟"
   ],
   [
    "البنية",
    "ما أقسامه وفروعه ومكوّناته؟"
   ],
   [
    "العلاقات الداخلية",
    "كيف ترتبط أجزاؤه بعضها ببعض؟"
   ],
   [
    "العلاقات الخارجية",
    "ما علاقته بالعلوم والأمور الأخرى؟"
   ],
   [
    "المنهجية",
    "كيف تُكتسب المعرفة فيه ويُتحقق من صحتها؟"
   ],
   [
    "الأعلام",
    "من أبرز من أسهموا في تأسيسه وتطويره؟"
   ],
   [
    "المدارس والاتجاهات",
    "ما أبرز مذاهبه واتجاهاته الفكرية؟"
   ],
   [
    "الأدلة والحجج",
    "على ماذا تستند مقولاته ونتائجه؟"
   ],
   [
    "الاتفاق والخلاف",
    "ما المتفق عليه؟ وما المختلف فيه؟ ولماذا؟"
   ],
   [
    "النقد",
    "ما أبرز الاعتراضات والإشكالات الواردة عليه؟"
   ],
   [
    "التطبيق",
    "كيف تُنزّل المعرفة النظرية على الواقع؟"
   ],
   [
    "الآثار",
    "ما النتائج المترتبة عليه مباشرة وغير مباشرة؟"
   ],
   [
    "حدود المعرفة",
    "ما الذي نعلمه يقينًا، وما الذي نظنه، وما الذي نجهله؟"
   ],
   [
    "الواقع والمستقبل",
    "إلى أين وصل اليوم؟ وما المسائل التي لا تزال مفتوحة؟"
   ]
  ]
 },
 {
  "id": "topic-bio",
  "type": "topics",
  "also": [],
  "name": "سيرة شخصية",
  "desc": "حياة شخص على مراحل: النسب، النشأة، التعليم، الإنجازات، المحن… مع التواريخ والأحداث والدروس.",
  "units": [
   "مرحلة",
   "حدث"
  ],
  "cols": [
   {
    "title": "التاريخ",
    "level": "stage",
    "role": "date",
    "color": "#1d1d1f",
    "width": 110
   },
   {
    "title": "مرحلة الحياة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 190
   },
   {
    "title": "الأحداث",
    "level": "event",
    "width": 360
   },
   {
    "title": "الشرح والتفاصيل",
    "level": "row",
    "width": 360
   },
   {
    "title": "المواقف والصفات",
    "level": "row",
    "color": "#fff7d6",
    "width": 260
   },
   {
    "title": "المصادر",
    "level": "row",
    "width": 200
   },
   {
    "title": "المعاني المستفادة",
    "level": "row",
    "color": "#fdeee6",
    "width": 240
   }
  ],
  "seed": [
   [
    null,
    "النسب والأسرة"
   ],
   [
    null,
    "المولد والنشأة"
   ],
   [
    null,
    "التعليم والتكوين"
   ],
   [
    null,
    "الأعمال والإنجازات"
   ],
   [
    null,
    "المحن والتحديات"
   ],
   [
    null,
    "الصفات والأخلاق"
   ],
   [
    null,
    "الأقوال والمؤلفات"
   ],
   [
    null,
    "الوفاة"
   ],
   [
    null,
    "الأثر والإرث"
   ]
  ]
 },
 {
  "id": "topic-axes",
  "type": "topics",
  "also": [],
  "name": "موضوع بالمحاور",
  "desc": "لكل محور نقاطه، ولكل نقطة شرح وأدلة ومصادر وخلاصة.",
  "units": [
   "محور",
   "نقطة"
  ],
  "cols": [
   {
    "title": "المحور",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 200
   },
   {
    "title": "النقطة",
    "level": "event",
    "width": 300
   },
   {
    "title": "الشرح",
    "level": "row",
    "width": 380
   },
   {
    "title": "الأدلة والشواهد",
    "level": "row",
    "color": "#fff7d6",
    "width": 300
   },
   {
    "title": "المصادر",
    "level": "row",
    "width": 220
   },
   {
    "title": "الخلاصة",
    "level": "row",
    "color": "#fdeee6",
    "width": 260
   }
  ],
  "seed": []
 },
 {
  "id": "topic-compare",
  "type": "topics",
  "also": [],
  "name": "مقارنة الأقوال",
  "desc": "لكل مسألة أقوالها، ولكل قول قائله ودليله والمناقشة والراجح.",
  "units": [
   "مسألة",
   "قول"
  ],
  "cols": [
   {
    "title": "المسألة",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 220
   },
   {
    "title": "القول",
    "level": "event",
    "width": 300
   },
   {
    "title": "القائل",
    "level": "row",
    "width": 180
   },
   {
    "title": "الدليل",
    "level": "row",
    "width": 320
   },
   {
    "title": "المناقشة",
    "level": "row",
    "width": 320
   },
   {
    "title": "الراجح",
    "level": "row",
    "color": "#fdeee6",
    "width": 240
   }
  ],
  "seed": []
 },
 {
  "id": "topic-research",
  "type": "topics",
  "also": [],
  "name": "بحث موجز",
  "desc": "عناوين فرعية، وتحت كل عنوان أفكار مع التفصيل والمصدر والصفحة.",
  "units": [
   "قسم",
   "فكرة"
  ],
  "cols": [
   {
    "title": "العنوان الفرعي",
    "level": "stage",
    "role": "stage",
    "color": "#e8f3ec",
    "width": 220
   },
   {
    "title": "الفكرة",
    "level": "event",
    "width": 320
   },
   {
    "title": "التفصيل",
    "level": "row",
    "width": 400
   },
   {
    "title": "المصدر والصفحة",
    "level": "row",
    "width": 220
   },
   {
    "title": "ملاحظات",
    "level": "row",
    "width": 260
   }
  ],
  "seed": []
 }
];
