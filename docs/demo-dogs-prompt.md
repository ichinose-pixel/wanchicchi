# デモの子 生成手順（Claude のチャット用）

Higgsfield の無制限枠は Claude Code からは使えないため、デモの子の写真は Claude のチャット（Higgsfield 連携あり）で生成する。
下の「貼り付ける指示文」をそのままチャットに貼る。最後に出る対応表（ラベルと job ID）を Claude Code に貼り戻すと、アプリに取り込まれる。

場面の一覧と撮影指示は、製品版でサーバーから生成するときの仕様も兼ねる。

---

## 貼り付ける指示文

````text
Higgsfield で、犬の育成アプリ「わんちっち」のデモ用に、リアルな子犬の写真を生成してください。
条件：
- モデルはすべて nano_banana_2_1、resolution 1k、aspect_ratio 3:4、use_case nature_animals、use_unlim: true（無制限枠を使う。クレジットは使わない。無制限で出せないものがあったら、クレジットで出さずにその旨を教えてください）
- 複数枚は generate_image_batch でまとめて出し、jobs_wait で完了を待ってから次の段階へ
- 失敗や、明らかに別の犬に見える結果は、同じ指示で1回だけ出し直す
- 写真は人物・文字・透かしなし

【段階1】3頭の基準写真（ラベル shiba/base, poodle/base, golden/base）
共通の撮影指示 = "Photorealistic smartphone photo, cozy bright Japanese apartment living room, light oak wooden floor, cream wool rug, low sofa softly blurred in the background, soft natural window light from the left, shallow depth of field, camera at the dog's eye level, full body visible and centered, generous space above the head, real fur detail, no people, no text, no watermark."
- shiba/base: "An 8-week-old red Shiba Inu puppy with a cream chest and cream cheeks, sitting and looking straight at the camera with a curious face. " + 共通の撮影指示
- poodle/base: "An 8-week-old apricot toy poodle puppy with soft curly fur and dark round eyes, sitting and looking straight at the camera with a curious face. " + 共通の撮影指示
- golden/base: "An 8-week-old golden retriever puppy with fluffy light golden fur and floppy ears, sitting and looking straight at the camera with a curious face. " + 共通の撮影指示

【段階2】犬ごとに12枚（3頭で36枚）。medias に、その犬の base の job_id を role "image_references" で渡す。
各プロンプトの先頭に必ず "The exact same puppy as in the reference image: same breed, same coat color and markings, same face, same eyes. " を付け、末尾に 共通の撮影指示 を付ける（walk だけは室内の指示を付けず、そのまま）。
ラベル（<dog> は shiba / poodle / golden）とプロンプト本体：
- <dog>/baby/idle: "Same age (8 weeks). Lying relaxed on the cream rug, chin resting on its front paws, calm eyes looking at the camera."
- <dog>/baby/happy: "Same age (8 weeks). Standing with its tail wagging and mouth slightly open in a happy smile, looking up at the camera, ears perked."
- <dog>/baby/eat: "Same age (8 weeks). Eating puppy kibble from a small ceramic bowl on the wooden floor, head down in the bowl."
- <dog>/baby/sleep: "Same age (8 weeks). Curled up fast asleep on the cream rug with eyes closed, a small knitted blanket nearby, warm evening lamp light instead of window light."
- <dog>/baby/sleepy: "Same age (8 weeks). Sitting on the rug in the middle of a big yawn, eyes half closed, sleepy."
- <dog>/baby/play: "Same age (8 weeks). Playfully pouncing on a small red rubber ball on the rug, front paws down and rear up in a play bow, energetic."
- <dog>/baby/bath: "Same age (8 weeks). Wrapped in a soft white towel right after a bath, fur slightly damp, sitting on the rug with a slightly sulky but cute face."
- <dog>/baby/sad: "Same age (8 weeks). Lying by the front door entrance (genkan) looking up at the camera with lonely, pleading eyes, ears down."
- <dog>/baby/pet: "Same age (8 weeks). An adult's hand gently stroking the puppy's head from above (only the hand visible, no face), the puppy leaning into it with eyes closed contentedly."
- <dog>/baby/walk: "Same age (8 weeks). Wearing a small red harness and leash, trotting happily on a quiet residential street in Japan with cherry-tree-lined sidewalk, soft morning light, camera low at the puppy's eye level, full body visible, photorealistic smartphone photo, no people faces, no text, no watermark."
- <dog>/young/idle: "The same dog grown to about 6 months old: longer legs and body, adolescent proportions, same coat and markings. Lying relaxed on the cream rug, chin on its front paws, looking at the camera."
- <dog>/adult/idle: "The same dog fully grown at about 2 years old: adult size and proportions, same coat and markings. Lying relaxed on the cream rug, chin on its front paws, looking at the camera."

【段階3】犬ごとに6枚（3頭で18枚）。
- young の3枚は medias に <dog>/young/idle と <dog>/base の job_id を image_references で渡し、先頭に "The exact same dog as in the first reference image, about 6 months old, same coat and markings. " を付け、末尾に 共通の撮影指示
- adult の3枚は medias に <dog>/adult/idle と <dog>/base の job_id を image_references で渡し、先頭に "The exact same dog as in the first reference image, fully grown at about 2 years old, same coat and markings. " を付け、末尾に 共通の撮影指示
ラベル（<stage> は young / adult）とプロンプト本体：
- <dog>/<stage>/happy: "Standing with its tail wagging and mouth open in a happy smile, looking up at the camera."
- <dog>/<stage>/eat: "Eating kibble from a ceramic bowl on the wooden floor, head down in the bowl."
- <dog>/<stage>/sleep: "Curled up fast asleep on the cream rug with eyes closed, warm evening lamp light instead of window light."

【最後に】全部で57枚。全部終わったら show_generation_by_ids で一覧を表示し、次の形式の対応表を1つのコードブロックで出してください（失敗したものは job_id の欄に FAILED）：
label,job_id
shiba/base,xxxxxxxx-....
...
````
