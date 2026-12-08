# Casablanca bilingual product source

Review reference for DATA-01. The three screenshots show HCP Table 17-21, which reports observed average retail prices in Casablanca for 2024, 2023 and 2022. The workbook is the 2025 edition of the Annuaire statistique du Maroc and the worksheet is `t 21`. The table below lists all 87 priced product variants across the three screenshots and their original workbook rows.

Arabic headings and variants are kept in separate columns as printed in the workbook. The data engineer can combine them where the variant needs context. The 2024 values come from column C. They keep three decimal places where present after removing spreadsheet floating-point noise. Use the original package or measurement in column B with each amount. Gofti’s demo prices are fictional.

| French product | Arabic heading | Arabic variant | Source unit | 2024 MAD per source unit | Workbook cells |
| --- | --- | --- | --- | ---: | --- |
| Abats — Foie | السلابة | كبد | Kg | 168.021 | `G9`, `G10`, `C10` |
| Poulet — Roumi sur pied | الدجاج | دجاج رومي حي | Kg | 20.859 | `G11`, `G12`, `C12` |
| Poulet — Roumi préparé | الدجاج | دجاج رومي مذبوح | Kg | 40.864 | `G11`, `G13`, `C13` |
| Viande de boeuf — Avec os | لحم البقر | بالعظم | Kg | 98.768 | `G14`, `G15`, `C15` |
| Viande de boeuf — Sans os | لحم البقر | بدون عظم | Kg | 133.644 | `G14`, `G16`, `C16` |
| Viande de boeuf — Viande hachée | لحم البقر | كفتة | Kg | 111.140 | `G14`, `G17`, `C17` |
| Viande de mouton — Avec os | لحم الغنم | بالعظم | Kg | 127.708 | `G18`, `G19`, `C19` |
| Viande de mouton — Côtelettes | لحم الغنم | ضلوع الغنم | Kg | 140.394 | `G18`, `G20`, `C20` |
| Crevettes — Roses | الأربيان | وردي | Kg | 90.496 | `G21`, `G22`, `C22` |
| Merlan — Petit | الميرلان | حجم صغير | Kg | 82.588 | `G23`, `G24`, `C24` |
| Merlan — Moyen | الميرلان | حجم متوسط | Kg | 77.865 | `G23`, `G25`, `C25` |
| Pageot — Petit | الباجو | حجم صغير | Kg | 70.014 | `G26`, `G27`, `C27` |
| Pageot — Moyen | الباجو | حجم متوسط | Kg | 93.694 | `G26`, `G28`, `C28` |
| Sardines — Petit | السردين | حجم صغير | Kg | 17.482 | `G29`, `G30`, `C30` |
| Sardines — Gros | السردين | حجم كبير | Kg | 16.599 | `G29`, `G31`, `C31` |
| Sole — Petit | سمك موسى | صغير | Kg | 82.999 | `G32`, `G33`, `C33` |
| Sole — Moyen | سمك موسى | متوسط | Kg | 100.786 | `G32`, `G34`, `C34` |
| Carottes — Muscates | الجزر | موسكا | Kg | 7.201 | `G35`, `G36`, `C36` |
| Carottes — Tout-venant | الجزر | خليط | Kg | 5.190 | `G35`, `G37`, `C37` |
| Choux-fleurs — Tout-venant | القرنبيط | خليط | Kg | 10.140 | `G38`, `G39`, `C39` |
| Haricots frais — Tout-venant | اللوبية الطرية | خليط | Kg | 14.650 | `G40`, `G41`, `C41` |
| Navet — Blanc | الفجل | أبيض | Kg | 8.765 | `G42`, `G43`, `C43` |
| Oignons — Secs | البصل | جاف (يابس) | Kg | 7.268 | `G44`, `G45`, `C45` |
| Oignons — Verts | البصل | أخضر | Kg | 5.132 | `G44`, `G46`, `C46` |
| Pomme de terre — Blanche | البطاطس | بيضاء | Kg | 6.529 | `G47`, `G48`, `C48` |
| Pomme de terre — Rouge | البطاطس | حمراء | Kg | 6.483 | `G47`, `G49`, `C49` |
| Salade — Laitue | سلطة | خس | Kg | 2.325 | `G50`, `G51`, `C51` |
| Tomates — Petites | الطماطم | حجم صغير | Kg | 5.449 | `G52`, `G53`, `C53` |
| Tomates — Grosses | الطماطم | حجم كبير | Kg | 7.443 | `G52`, `G54`, `C54` |
| Bananes — Locales | الموز | محلي | Kg | 12.213 | `G55`, `G56`, `C56` |
| Oranges — Navels | البرتقال | النافيل | Kg | 10.836 | `G57`, `G58`, `C58` |
| Oranges — Valencia | البرتقال | فلانسيا | Kg | 8.352 | `G57`, `G59`, `C59` |
| Pomme — Golden locale | التفاح | كولدن محلية | Kg | 18.947 | `G74`, `G75`, `C75` |
| Pomme — Délicieuse locale | التفاح | دليسيوز محلية | Kg | 17.448 | `G74`, `G76`, `C76` |
| Menthe — Tout-venant | النعناع | خليط | Kg | 10.042 | `G77`, `G78`, `C78` |
| Blé dur — Local | القمح الصلب | المحلي | Kg | 6.250 | `G79`, `G80`, `C80` |
| Blé tendre — Local | القمح الطري | المحلي | Kg | 5.063 | `G81`, `G82`, `C82` |
| Couscouss — En vrac à base de blé | الكسكس | غير معلب من القمح الخالص | Kg | 13.183 | `G83`, `G84`, `C84` |
| Couscouss — En paquet à base de blé | الكسكس | معلب من القمح الخالص | Kg | 14.990 | `G83`, `G85`, `C85` |
| Farine — De blé dur | الدقيق | من القمح الصلب | Kg | 8.979 | `G86`, `G87`, `C87` |
| Farine — De luxe | الدقيق | الممتاز | Kg | 4.521 | `G86`, `G88`, `C88` |
| Pain — Rond de blé tendre | الخبز | خبز دائري من القمح الطري | Unité | 1.200 | `G89`, `G90`, `C90` |
| Pain — Baguette | الخبز | باكيط | Unité | 1.200 | `G89`, `G91`, `C91` |
| Pain — Rond de blé dur | الخبز | خبز دائري من القمح الصلب | Unité | 1.625 | `G89`, `G92`, `C92` |
| Pates alimentaires — Spaghetti aux oeufs | عجائن غدائية | سباكيتي بالبيض | P. 250g | 13.076 | `G93`, `G94`, `C94` |
| Viennoiserie — Croissant | معجنات | هلالية | Unité | 3.250 | `G95`, `G96`, `C96` |
| Viennoiserie — Petit-pain au chocolat | معجنات | خبيزة بالشكولاطة | Unité | 3.250 | `G95`, `G97`, `C97` |
| Riz — Grain long en vrac | الأرز | أرز طويل غير معلب | Kg | 18.083 | `G98`, `G99`, `C99` |
| Riz — Grain court en vrac | الأرز | أرز قصير غيرمعلب | Kg | 17.221 | `G98`, `G100`, `C100` |
| Lait concentre — Nestlé | الحليب المركز | نسلي | B.395 g | 28.652 | `G101`, `G102`, `C102` |
| Lait en poudre — Nido | الحليب المسحوق | نيدو | B. 400 g | 39.965 | `G103`, `G104`, `C104` |
| Lait frais — Pasteurisé | الحليب الطري | مبستر | 1/2 L | 4.000 | `G105`, `G106`, `C106` |
| Yaourt — Raïbi | يوغورت | رايبي | Unité | 2.500 | `G107`, `G108`, `C108` |
| Yaourt — Vanille | يوغورت | فانيلا | Unité | 2.500 | `G107`, `G109`, `C109` |
| Beurre — Industriel en vrac | الزبدة | صناعية غير معلبة | Kg | 98.889 | `G110`, `G111`, `C111` |
| Beurre — Beldi | الزبدة | طبيعية (بلدية) | Kg | 81.563 | `G110`, `G112`, `C112` |
| Oeufs — Oeufs industriels | البيض | بيض صناعي | Unité | 1.324 | `G113`, `G114`, `C114` |
| Huile de table — Huile d'olives en vrac | زيت المائدة | زيت الزيتون غير معلب | Litre | 94.896 | `G115`, `G116`, `C116` |
| Huile de table — Huile d'arachides | زيت المائدة | زيت الفول السوداني | Litre | 18.981 | `G115`, `G117`, `C117` |
| Feves seches — Entières | الفول الجاف | كامل | Kg | 16.292 | `G118`, `G119`, `C119` |
| Feves seches — Concassées | الفول الجاف | مكسر | Kg | 17.650 | `G118`, `G120`, `C120` |
| Haricots secs — Blancs | اللوبية الجافة | بيضاء | Kg | 25.838 | `G121`, `G122`, `C122` |
| Lentilles — En vrac | العدس | غير معلب | Kg | 18.278 | `G138`, `G139`, `C139` |
| Poids-chiches — Gros | الحمص | كبير | Kg | 28.303 | `G140`, `G141`, `C141` |
| Poids-chiches — Tout-venant | الحمص | خليط | Kg | 19.833 | `G140`, `G142`, `C142` |
| Concentré de tomates — Boîte de 1 kg | مركز الطماطم | علبة 1كلغ | B. 1 Kg | 29.617 | `G143`, `G144`, `C144` |
| Concentré de tomates — Boîte de 70 g | مركز الطماطم | علبة 70 غ | B. 70 g | 4.689 | `G143`, `G145`, `C145` |
| Olives — Vertes | الزيتون | أخضر | Kg | 33.740 | `G146`, `G147`, `C147` |
| Olives — Rouges | الزيتون | أحمر | Kg | 32.790 | `G146`, `G148`, `C148` |
| Olives — Noires | الزيتون | أسود | Kg | 35.707 | `G146`, `G149`, `C149` |
| Raisins secs — Blancs | الزبيب الجاف | أبيض | Kg | 61.917 | `G150`, `G151`, `C151` |
| Raisins secs — Noirs | الزبيب الجاف | أسود | Kg | 49.467 | `G150`, `G152`, `C152` |
| Sucre — En morceaux | السكر | مقطع | B. 1 Kg | 6.399 | `G153`, `G154`, `C154` |
| Sucre — En semoule | السكر | مسحوق (سنيدة) | Kg | 10.783 | `G153`, `G155`, `C155` |
| Sucre — En pain | السكر | قالب | Unité | 12.382 | `G153`, `G156`, `C156` |
| Café — En vrac ordinaire | البن | غير معلب عادية | 250 g | 17.000 | `G157`, `G158`, `C158` |
| Eaux minerales — Gazeuses | المياه المعدنية | غازية | B. 75 cl | 7.023 | `G159`, `G160`, `C160` |
| Eaux minerales — Non gazeuses | المياه المعدنية | غير غازية | B. 150 cl | 5.383 | `G159`, `G161`, `C161` |
| Limonade — Coca-cola | المشروبات الغازية | كوكا كولا | B. 1 L | 8.350 | `G162`, `G163`, `C163` |
| Limonade — Fanta orange | المشروبات الغازية | فانتا برتقال | B. 1 L | 6.467 | `G162`, `G164`, `C164` |
| Limonade — Blanche | المشروبات الغازية | بيضاء | B. 1 L | 8.317 | `G162`, `G165`, `C165` |
| Limonade — Schweppes tonic | المشروبات الغازية | شويبس طونيك | B. 1 L | 12.300 | `G162`, `G166`, `C166` |
| Butane — Camping-gaz | الغاز (بوطان) | كومبين كاز | Unité | 11.563 | `G167`, `G168`, `C168` |
| Butane — But-à-gaz | الغاز (بوطان) | بوطاكاز | Unité | 46.250 | `G167`, `G169`, `C169` |
| Détergent — Pour lessive à la machine | مواد التنظيف | الغسيل بالآلة (علبة) | P.1Kg | 21.207 | `G170`, `G171`, `C171` |
| Détergent — Pour lessive à la main en paquet | مواد التنظيف | الغسيل باليد (علبة) | P. 215 g | 5.200 | `G170`, `G172`, `C172` |
| Détergent — Pour lessive à la main en sachet | مواد التنظيف | الغسيل باليد(كيس) | P. 120 g | 3.000 | `G170`, `G173`, `C173` |

Source workbook in the ETL repository is `extract/raw_data/2025_17.Indice des prix_AS  2025.xlsx`.
