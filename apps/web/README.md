# @csb/web

frontend-ul, vite + react + ts. ecranele sunt dupa figma (pagina Prototip).

```bash
npm run dev:web        # din root, porneste pe http://localhost:5173
```

`/api` merge prin proxy-ul din vite la backend (`http://localhost:3000`), deci local nu trebuie cors.
pe desktop aplicatia apare intr-o rama de telefon 393x852 ca in figma, pe telefon e pe tot ecranul.

## mod demo (fara backend)

pt prezentare si cine vrea sa vada aplicatia fara sa porneasca baza de date.

```bash
npm run dev:web        # apoi deschizi http://localhost:5173/?demo
VITE_DEMO=1 npm run build -w apps/web   # build doar cu demo
```

- pe login alegi rolul: student (Ana Popescu), profesor sau administrator
- `src/api/demo.ts` face aceleasi verificari ca backendul: de la 18:00 pt studenti, limita pe zi, locuri pe interval, mentenanta anuleaza rezervarile
- datele stau in localStorage si se refac in fiecare zi relativ la azi; din profil le poti reseta
- sesiunea de demo e separata de cea reala (`csb.session.demo`)

## teste e2e (cypress)

`cypress/e2e/rezervare.cy.ts` trece prin fluxul principal pe modul demo: lista de baze + cautare,
rezervare ca profesor pana in Rezervari, regula de 18:00, limita zilnica la bazin, anulare.
ora e fixata in teste (miercuri 12:00), deci rezultatul nu depinde de cand le rulezi.

```bash
npm run dev:web                          # intr-un terminal
npm run e2e -w apps/web                  # headless in chrome
npm run e2e:open -w apps/web             # interfata cypress, vezi pas cu pas
npx cypress run --browser chromium       # din apps/web, daca ai chromium in loc de chrome
```

prima data, daca lipseste binarul: `npx cypress install` din `apps/web`.
in ci ruleaza jobul `web-e2e` pe build-ul de demo.

`cypress/e2e/booking_flow.cy.ts` (E2E-01) trece prin fluxul studentului pe api-ul real: rezerva 18:00–18:30,
anuleaza, apoi verifica regula de 18:00. are nevoie si de backend (`npm run dev` din root), pornit pe o baza
de test, cu `NODE_ENV=development` si `admin@usm.ro` in `ADMIN_EMAILS`; fara `VITE_GOOGLE_CLIENT_ID` in web.
isi creeaza singur baza sportiva si o sterge la final. in ci ruleaza in jobul `e2e`.
nu folosi electronul default din cypress: acolo nu merg tranzitiile css si pica testul de anulare (swipe).

pe main, workflow-ul `pages` publica demo-ul la https://ip-echipa5.github.io/PlayUSV/
(o singura data: settings → pages → source = github actions, trebuie admin pe repo)
