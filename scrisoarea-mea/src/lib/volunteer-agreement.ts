export const HOST_SIGNER = "Eugen Costachescu"
export function normalizeSigner(name: string) {
    return name.normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("ro-RO")
}
export type AgreementTerms = {
    name: string; email: string; contractNumber: string; startDate: string; endDate: string
    coordinator: string; hostName: string; hostCui: string; hostAddress: string
    schedule: string; coordinatorContact: string
}
export function agreementDocument(t: AgreementTerms) {
    return [
        "CONTRACT DE VOLUNTARIAT ȘI ANEXE",
        `Nr. ${t.contractNumber} | Legea nr. 78/2014 | Versiunea 1`,
        "1. Părțile",
        `Organizația-gazdă: ${t.hostName}, CUI ${t.hostCui}, sediul ${t.hostAddress}, reprezentată de ${HOST_SIGNER}. Voluntar: ${t.name}, email verificat: ${t.email}. Domiciliul declarat de voluntar este consemnat în evidența de semnare și face parte din contract. Proiectul este aprobat de reprezentant; contractul real se încheie numai după semnarea valabilă de către ambele părți, înainte de începerea activității.`,
        "2. Activitatea, perioada, programul și locul",
        `Activitate de interes public, neremunerată, în sprijinul proiectului Visuri pe Hârtie, exclusiv remote. Perioada planificată: ${t.startDate} – ${t.endDate}, fără activitate înaintea semnării de ambele părți. Disponibilitate și program convenit: ${t.schedule}. Coordonator: ${t.coordinator}; contact: ${t.coordinatorContact}. Pontajul reflectă timpul efectiv, validat de coordonator. Nu sunt stabilite cote obligatorii de scrisori.`,
        "3. Drepturi și cerințe",
        "Voluntarul are dreptul la activitate potrivită capacității, instruire, condiții de protecție, confidențialitate, timp liber adecvat și certificat cu raport de activitate la cerere. Cerințe: capacitate legală deplină (fluxul online este destinat persoanelor de cel puțin 18 ani), utilizarea unui calculator și internetului, comunicare respectuoasă și aptitudine pentru activitate remote la calculator. Nu presupune activitate fizică specială sau contact direct cu minorii.",
        "4. Obligații",
        "Voluntarul respectă fișele anexate, instrucțiunile, confidențialitatea pe durata contractului și timp de 2 ani după încetare; își anunță indisponibilitatea, înregistrează corect timpul și nu contactează direct minorii. Organizația asigură coordonarea, instruirea, protecția specifică activității, evidența și evaluarea, precum și un exemplar electronic al documentelor. Datele sunt utilizate pentru administrarea și evidența voluntariatului.",
        "Cheltuielile eligibile ocazionate de activitate se pot suporta în limita bugetului cu acord prealabil; nu constituie remunerație. Orice renunțare la cheltuieli se consemnează separat conform legii.",
        "5. Încetarea, modificarea și litigiile",
        "Contractul încetează la termen sau la îndeplinirea prestațiilor, de comun acord, la încetarea organizației, prin denunțare unilaterală motivată în scris cu preaviz de 15 zile, ori prin reziliere pentru neîndeplinirea obligațiilor în condițiile legii și contractului. Modificările se convin în scris. Litigiile se soluționează amiabil, prin mediere sau la instanța competentă. Contractul este redactat în limba română; fiecare parte are acces la exemplarul electronic cu ambele acceptări. Anexele fac parte integrantă.",
        "ANEXA 1. FIȘA DE VOLUNTARIAT",
        "Identifică centre de plasament, case de copii, DGASPC și organizații care sprijină copii vulnerabili. Contactează numai reprezentanții instituționali; prezintă inițiativa, solicită denumirea juridică, CUI și date de contact oficiale. Colectează scrisori exclusiv prin reprezentanți autorizați, anonimizate, fără date de identificare ale copilului sau fotografii ale acestuia. Încarcă instituțiile, scrisorile și pontajele în portal, pentru aprobarea administratorului. Nu publica, nu promite finanțare, nu solicita date sensibile. Criterii de evaluare: acuratețe, confidențialitate, calitatea dosarelor și evidența timpului efectiv.",
        "ANEXA 2. FIȘA DE PROTECȚIE ȘI CONFIDENȚIALITATE",
        "Lucrează într-un spațiu sigur, cu echipamente în stare bună, iluminare adecvată și pauze regulate. Folosește contul propriu, o parolă unică, dispozitiv securizat și conexiune de încredere. Nu distribui accesul, nu retransmite scrisori prin conturi personale, nu păstra copii după transmitere și nu publica informații în social media. Anunță imediat coordonatorul despre incidente, materiale neanonimizate, riscuri și indisponibilitate. Nu desfășura alte activități fără acord și instruire. În caz de urgență pune siguranța pe primul loc.",
        `Contact pentru instruire sau incidente: ${t.coordinatorContact}. Confirmați că ați înțeles instrucțiunile; dacă este necesară instruire suplimentară, solicitați-o înainte de activitate.`,
        "Semnare electronică simplă",
        "Confirmarea în cont înregistrează acordul asupra proiectului, respectiv simulează semnarea în modul TEST. Aplicația păstrează textul, amprenta SHA-256, contul și momentul acceptărilor. Aceste confirmări nu înlocuiesc semnăturile valabile juridic necesare contractului real."
    ].join("\n\n")
}
