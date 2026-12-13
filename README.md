# 🐠 Akvariumas – interaktyvus žaidimas vaikams

Televizoriuje plaukioja žuvytės. Telefono kamera nukreipta į televizorių: ji mato ir ekraną, ir vaiko ranką prieš jį.
Lėtai judinant ranką žuvytės atplaukia ir suka ratus aplink ją. Greitai mostelėjus jos išsigąsta ir išsilaksto.
Ranka galima pradurti burbulus (pasigirsta „pop“).

**Maitinimas:** suspausk kumštį ir atgniaužk, ir iš delno iškris vienas maisto kąsnelis. Žuvytės jį suės ir paaugs.
**Vienu metu ekrane gali būti ne daugiau 3 kąsnelių.** Kairėje viršuje matyti 3 vietos; kol jos užimtos,
naujas kąsnelis neiškrenta (skydelis sumirksi raudonai, prie rankos pasirodo ⏳). Kąsnelis ant dugno
ištirpsta po ~14 s. Užaugusi iki didžiausio dydžio žuvytė sužiba auksinėmis žvaigždutėmis.

**Misija – 5 lygiai (prasideda automatiškai):**
1. 🐣 **Išmaitink mažylę** (~22 kąsneliai).
2. 🥚 **Apsaugok ikrelius:** 30 s į juos lenda 7 krabai ir bando nusinešti. Mojuok ranka šalia krabo,
   ir jis pabėgs (nešamą ikrelį paleis). Išsirita tiek mažylių, kiek ikrelių išsaugota (bent 1).
3. 🐟 **Užaugink mažylius** (~25 kąsnelius kiekvienam). Kai visi užauga, atsidaro lobio skrynia.
4. ⭐ **Auksinė žuvytė** (~29 kąsneliai). Ji drovi, ranką reikia judinti lėtai. Ryklys taikosi būtent į ją.
5. 👑 **Ryklių karalius:** didelis ryklys su karūna, jį reikia išvyti 3 kartus. Tada pasirodo vaivorykštė,
   visos žuvytės šoka ratu, ir prasideda laisvas žaidimas.

Viršuje esantis skydelis rodo lygį ir jo pavadinimą, 5 žvaigždutes ir didelį skaičių: **🍤 N** (kiek dar
kąsnelių iki kito lygio), **⏱** (ikrelių lygyje) arba **x/3** (karaliaus lygyje). Po skaičiumi yra bendra
lygio juosta, o virš kiekvienos auginamos žuvytės – jos augimo juostelė.
Įveikus lygį, žaidimas **4 s sustoja**: ekranas pritemsta, pasirodo užrašas „N LYGIS ĮVEIKTAS!“,
žvaigždutės ir tai, kas laukia toliau. Visa misija trunka apie 10–15 min.
Jei 2 min niekas nežaidžia, misija prasideda iš naujo. Ją taip pat galima paleisti iš naujo telefono
mygtuku **🔄 Nauja misija** arba TV klavišu `n`. Klavišas `v` įjungia laisvą žaidimą su visomis žuvytėmis.

**🦀 Krabai:** kiekviename auginimo lygyje (ir laisvame žaidime) pirmą kartą po 15 s, vėliau kas 22–32 s
smėliu atropoja krabas (nuo 3 lygio kartais du). Jis ėda ant dugno nukritusį maistą. Virš jo matyti juostelė
ir laikrodis: jei per 14 s krabo neišvaro, jis **įgnybia** didžiausią auginamą žuvytę, ir ji sumažėja.

**🦈 Ryklys:** nuo 3 lygio (ir laisvame žaidime) pirmą kartą po 15 s, vėliau kas 30–45 s. Prieš tai skamba
„dun-dun“, pasirodo užrašas „Ryklys artėja!“. Ryklys vagia maistą, o žuvytės nuo jo bėga. Vaikai jį išvaro
**mojuodami ranka šalia jo**: mažėja juostelė virš ryklio. Šalia jos rodomas laikmatis **⏱ 25**.
Jei per 25 s ryklio neišvaro, jis **išvaiko žuvytes, ir lygis prasideda iš naujo** (auginamos žuvytės vėl mažytės).
Išvijus visos žuvytės paauga, o skaitiklis „🦈 išvyta“ padidėja. Iškviesti: telefono mygtukas 🦈 arba TV klavišas `k`.

**🎁 Bonusai:** kas ~20–30 s iš dugno kyla didelis švytintis burbulas. Paliesk jį ranka, kol neišplaukė:
- 🎁 **dovana** – auginamos žuvytės paauga;
- 🌟 **auksinis maistas** – iš viršaus krenta 6 auksiniai kąsneliai (į 3 kąsnelių ribą neįskaičiuojami, augina dvigubai);
- 🛡️ **apsauga** – 20 s jokių plėšrūnų (esami iškart pabėga; ikrelių lygyje būna tik šis bonusas).

TV klavišai bandymams: `c` – krabas, `b` – bonusas, `k` – ryklys.

**Du vaikai kartu:** telefonas mato iki 4 rankų. Kiekviena ranka TV ekrane švyti savo spalva
(mėlyna, geltona, žalia, raudona) – spalvotas diskas su ✋ ir uodegėle; maistas tos pačios spalvos.
Telefono ekrane rankos nuspalvintos tomis pačiomis spalvomis. Žuvytės pasiskirsto tarp rankų,
o vieno vaiko mostas išgąsdina tik tas žuvytes, kurios yra arti.

## Kur stovėti

### ✋ Žymeklio režimas (numatytasis, paprasčiausias)

```
   [ TV ekranas ]
        📱              ← telefonas gulsčiai po TV arba šalia jo, kamera ĮVAIKUS
        ⋮  1–2 m
     🧒    🧒           ← vaikai stovi ar sėdi prieš telefoną
```

- Kamera televizoriaus nemato, todėl kalibruoti nereikia, o rožiniai kampai TV ekrane pasislepia.
- Rankos judesys kadre ištempiamas per visą TV ekraną, todėl siekti viršaus nereikia. TV rodo ✋ (atvira ranka)
  arba ✊ (kumštis): taip vaikas mato, kur yra jo „ranka“ ir ar kumštis atpažintas.
- **📏 Zona:** 6 s pamojuok ranka visur, kur vaikas pasiekia. Tada šis plotas tampa visu TV ekranu.
  Mažiems vaikams taip lengviausia pasiekti ekrano kampus.
- **↔ Veidrodis** įjungtas, kai kamera žiūri į vaikus: ranka į dešinę reiškia žymeklį į dešinę.
  Jei telefonas stovi už vaikų, veidrodį išjunk.
- **🔄📷** perjungia galinę ir priekinę kamerą.

### 📺 Per TV ekraną (ranka „liečia“ ekraną)

```
   [ TV ekranas ]          ← vaikai stovi čia: 0,3–1 m nuo TV, rankos prieš ekraną (ekrano neliečia)
     🧒      🧒               stovi šonuose / žemiau, kad galvos neuždengtų rožinių kampų
          ⋮
          ⋮  2–3 m
          📱                ← telefonas ant stovo arba lentynos, AUKŠČIAU vaikų galvų,
                              nukreiptas į TV, kad kadre matytųsi visi 4 kampai
```

- Ranka „liečia“ ekraną toje vietoje, kur ją mato **telefonas**, ne vaikas. Kuo arčiau ekrano
  laikoma ranka, tuo labiau sutampa tai, ką mato vaikas, su tuo, kur atplaukia žuvytės.
- Jei vaikas uždengia rožinį kampą, žaidimas tęsiasi su paskutine kalibracija. Telefoną tada geriau nejudinti.

## Kaip veikia

```
 Kompiuteris ──HDMI──► TV: tv.html (akvariumas + 4 rožiniai žymekliai kampuose)
      ▲                           ▲
      │ WebRTC (PeerJS)           │ kamera mato TV ir ranką
      │                           │
 Telefonas: phone.html ── MediaPipe Hands (rankos taškai)
                       ── žymeklių paieška -> homografija (kameros vaizdas -> TV koordinatės)
```

1. **Kalibravimas.** TV ekrano kampuose rodomi 4 ryškiai rožiniai (#ff00ff) kvadratai. Telefonas kiekviename
   kadre randa jų centrus, iš 4 taškų porų apskaičiuoja homografiją (perspektyvos transformaciją) ir taip
   žino, kurią TV vietą „dengia“ ranka. Kai telefonas pajuda, kalibravimas atsinaujina pats.
   Jei ranka uždengia žymeklį, naudojama paskutinė gera kalibracija.
   Jei žymeklių rasti nepavyksta, spausk **„4 kampai rankiniu būdu“** ir bakstelk TV ekrano kampus
   (tada telefonas turi stovėti nejudėdamas).
2. **Ranka.** Naudojamas nemokamas Google MediaPipe Hand Landmarker modelis. Jis veikia telefone, naršyklėje.
   Vaizdas niekur nesiunčiamas, į TV keliauja tik rankos taškų koordinatės.
3. **Ryšys.** Telefonas ir TV puslapis jungiasi tiesiogiai per WebRTC. Viešas nemokamas PeerJS serveris
   reikalingas tik susipažinti (perduoda TV kodą).

## Žaidimas namuose

1. Kompiuteris prijungtas prie TV per HDMI. Atidaryk `…/tv.html`, spausk **„Per visą ekraną“**.
2. Telefonu nuskenuok QR kodą iš TV, spausk **„Pradėti“**, leisk naudoti kamerą.
3. Telefoną laikyk **gulsčiai**, 1,5–3 m nuo TV, kad kadre matytųsi visi 4 rožiniai kampai.
   Geriausia telefoną padėti ant stovo arba atremti. Vaikas ranką kiša tarp telefono ir TV.
4. Viršuje turi degti trys žali ženklai: **TV ✓ · Ekranas ✓ · Ranka ✓**.

TV klaviatūra: `f` – per visą ekraną, `q` – QR kodas, `m` – paslėpti žymeklius, `h` – rankos švytėjimas,
`d` – derinimo informacija, `r` – žuvytės vėl mažos. Pelė TV ekrane taip pat veikia kaip „ranka“,
o pelės paspaudimas pabarsto maisto (patogu išbandyti be telefono).

Jei kamera neveikia, telefone spausk **„Pirštu ant ekrano“**: tada telefonas veikia kaip jutiklinis kilimėlis
(keli pirštai = kelios rankos, bakstelėjimas = maistas).

## Jei „Ekranas“ nerandamas

- Spausk 🔍 telefone: dešinėje viršuje matysi, kuriuos taškus kamera laiko rožiniais.
  Turi būti lygiai 4 dėmės. Paslink **„Jautrumas“** slankiklį.
- TV per ryškus, ir kamera rožinę mato kaip baltą: sumažink TV ryškumą arba kontrastą
  (arba įjunk kambaryje šviesą, kad kamera mažiau „išdegintų“ ekraną).
- Rožiniai daiktai kambaryje (žaislai, drabužiai) gali trukdyti. Telefono derinimo vaizdas parodys, kas trukdo.

## Talpinimas (GitHub Pages)

iPhone kamera naršyklėje veikia tik per **HTTPS**, todėl puslapiai talpinami GitHub Pages:

1. github.com → *New repository* (pvz., `akvariumas`, Public).
2. Įkelk visą šio aplanko turinį (*Add file → Upload files* arba `git push`).
3. *Settings → Pages → Build and deployment → Deploy from a branch → main / (root)* → *Save*.
4. Po minutės: `https://<vartotojas>.github.io/akvariumas/tv.html` atidaryk kompiuteryje prie TV.

Interneto reikia: bibliotekos (PeerJS, MediaPipe, QR) kraunamos iš CDN.
Rankų modelis pirmą kartą siunčiamas ~17 MB, vėliau naršyklė jį laiko talpykloje.

## Vietinis bandymas

```powershell
python -m http.server 8765
```
Atidaryk `http://localhost:8765/tv.html` ir antrame skirtuke `phone.html#<TV kodas>` (režimas „Pirštu ant ekrano“).
Telefono kamera per `http://` neveiks: tam reikia GitHub Pages.

Testai (kalibravimas, homografija, žymeklių paieška sintetiniuose kadruose):
```powershell
node test/calib.test.mjs
```

## Failai

| Failas | Paskirtis |
|---|---|
| `tv.html`, `js/aquarium.js` | akvariumas: fonas, jūržolės, žuvytės (elgsena), burbulai, žymekliai, ryšys |
| `phone.html`, `js/phone.js` | kamera, MediaPipe, kalibravimas (auto/rankinis), siuntimas į TV |
| `js/mission.js` | 5 lygių misija, lygio pauzė, skydelis |
| `js/shark.js`, `js/crabs.js` | plėšrūnai: ryklys (ir karalius), krabai |
| `js/bonus.js` | bonusų burbulai |
| `js/calib.js` | homografija, rožinių žymeklių paieška, rankos atvirumas (be DOM, testuojama node) |
| `test/calib.test.mjs` | testai |
