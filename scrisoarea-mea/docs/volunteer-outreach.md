# Voluntariat remote: outreach și scrisori (MVP)

## Obiectiv
Voluntarii contactează conducerile centrelor de plasament, caselor de copii, DGASPC și ONG-urilor, prezintă inițiativa, documentează instituția și transmit scrisori anonimizate pentru moderare. Eliminăm transferurile repetate prin email personal și introducerea dublă.

## Flux și reguli
- Administratorul invită o adresă de email; persoana își creează/verifică propriul cont existent. Nu acordăm rol PARTNER sau ADMIN. Voluntariatul este un drept separat, legat de ID-ul contului verificat.
- Înainte de activare: contract scris, înregistrat, fișă de voluntariat și fișă de protecție, desemnarea coordonatorului, instrucțiuni GDPR și predarea exemplarului voluntarului. Pachetul PDF este un proiect pentru verificare/completare și semnare externă; aplicația nu semnează în numele părților. Administratorul confirmă documentele efective.
- Voluntarul lucrează numai pe perioada contractuală, exclusiv asupra propriilor contacte și scrisori. Revocarea accesului este imediată. Nu contactează direct minorii, nu solicită bani sau CNP, adrese, fotografii ale copiilor, dosare medicale.
- CUI este al entității juridice responsabile (de exemplu DGASPC dacă centrul nu are CUI separat); contact instituțional, statutul contactului, localitate, județ și dovada/REFERINȚA confirmării de la reprezentantul autorizat. Nicio promisiune de finanțare.
- Fotografii/scanuri ale scrisorilor numai după anonimizare; stocare privată în DB, re-encodare JPEG fără metadate, fără public blob. Nu încărcăm documente de identitate, nume complete sau adrese ale copiilor. Admin verifică independent instituția și autorizarea, anonimizarea și exactitatea datelor. Importul creează o scrisoare PENDING_REVIEW pentru o instituție verificată și NU publică nimic. Administratorul poate verifica/înregistra o instituție nouă din contact și, ulterior, asocia explicit un cont oficial verificat al reprezentantului; voluntarul nu primește rol de partener. Media răspunde public doar dacă scrisoarea asociată este aprobată/vizibilă și URL-ul încă îi aparține.
- Pontaj zilnic efectiv, aprobat de coordonator/admin; fără emitere cât timp există pontaje în așteptare. Certificatul + raportul de activitate sunt generate după încheiere, pe baza pontajului aprobat. Număr unic și cod aleator pentru verificare minimală (fără identitatea voluntarului în pagina publică). Semnarea documentului final se face extern.
- Legea 78/2014 art. 10-13, 15-16: https://legislatie.just.ro/Public/DetaliiDocumentAfis/159292 . Modelele trebuie validate de reprezentantul legal înainte de utilizare. Responsabilul trebuie să stabilească perioada de păstrare și ștergere, baza legală și procedura de autorizare, inclusiv pentru documentele private ale voluntarilor.
- În prima versiune notificarea de invitație este manuală și verificarea se face prin URL/cod și QR; semnarea electronică este o fază ulterioară. Nu colectăm copii de acte în aplicație.

## Acceptare și QA
1. Vizitator/donator neinvitat interzis pentru operațiuni; voluntar A nu poate accesa datele B; verificare server-side la fiecare acțiune și descărcare.
2. Fără contract semnat confirmat, cont verificat și perioadă validă, nu există acces la activitate.
3. Scrisoarea nu apare public înainte de aprobarea standard. Media necunoscută/privată/respinsă/arhivată nu este accesibilă public.
4. Numai admin poate invita, valida, importa la instituții verificate, aproba pontaj, închide contractul și emite certificatul. Certificatul îngheață totalul și raportul.
5. Teste de migrare pe DB de test, build/typecheck, verificare flux complet pe staging cu date sintetice, backup și migrare aditivă Turso înainte de rollout. Fără date reale în repo.

## Rollout
1. Înainte de production, verifică destinația Turso, existența unui backup/recovery point și configurația datelor organizației. Nu folosi scriptul de push al întregii scheme.
2. Rulează migrarea aditivă, folosind variabilele bazei țintă deja configurate în mediul de execuție:
   `VOLUNTEER_MIGRATION_CONFIRM=YES node --import tsx scripts/migrate-volunteers.ts`
3. Publică aplicația după verificarea tabelelor, apoi smoke-test /voluntariat și /admin/voluntari cu un cont de test. Fără date reale în preview.
4. Coordonatorul validează modelele contractuale, procedura de autorizare și retenție, apoi invită voluntarul prin registru. Invitația nu este automată.
5. Rollback aplicație: revino la commitul anterior; tabelele noi pot rămâne neatinse. Nu șterge datele voluntarilor prin rollback.

## QA local
- `npm ci`, `npx prisma generate`, `npx tsc --noEmit`.
- `node --import tsx scripts/volunteer-outreach.test.ts` (reguli acces, date, generare contract și certificat cu QR).
- Pentru e2e se folosește exclusiv o bază nouă de test cu nume `/tmp/volunteer-qa-*.db` și schema de bază; rulează de două ori migrarea, apoi `node --import tsx scripts/seed-volunteer-qa.ts` cu TURSO_DATABASE_URL local.
- Pornește aplicația pe localhost:3000 cu baza locală, secret Better Auth de test și fără servicii de plată/email reale. Rulează `VOLUNTEER_QA_DB=/tmp/volunteer-qa-...db python scripts/volunteer-outreach.e2e.py`. Necesită Playwright Python, Pillow și Chromium; CHROMIUM_PATH este configurabil. Nu rula pe producție.
