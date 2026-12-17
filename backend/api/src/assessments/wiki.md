# Testy a procvičování

## K čemu to je

Testy a procvičování ověřují, že jsi látku modulu pochopil. Zároveň hlídají pořadí: další část modulu se otevře, až splníš tu předchozí.

Lektor si u každého modulu vybírá, jakou formou se bude procvičovat a testovat. Může to být výběr z možností, otevřená otázka hodnocená AI nebo rozhovor s AI.

## Kdo co dělá

- **Student** prochází testy a procvičování, vidí svoje výsledky a historii pokusů.
- **Lektor** k modulům svého kurzu přidává procvičování a testy, nastavuje je a upravuje otázky vstupního testu.
- **Garant** při schvalování kurzu vidí, jaké testy kurz má a jak jsou nastavené.
- **Superadmin** může testy upravovat u kteréhokoli kurzu.

## Jak to funguje

Každý modul má stejné pořadí kroků:

1. **Studijní text.** Nejdřív si přečteš výklad modulu.
2. **Vstupní test.** Krátké ověření, že víš, o čem modul je. Připraví ho AI spolu s kurzem a je povinný. Bez něj se procvičování neotevře.
3. **Procvičování.** Tady si látku zkoušíš. Chyby nevadí, procvičování je od toho, aby ses učil.
4. **Test modulu.** Ověří, co sis z modulu odnesl. Otevře se po vstupním testu a povinném procvičování.

Na konci kurzu může být ještě **závěrečný test kurzu**. Otevře se, až splníš povinné testy všech modulů.

Proč takové pořadí? Každý krok staví na předchozím. Test modulu nemá smysl psát bez přečteného textu a bez procvičení.

Zamykají jen povinné kroky. Nepovinné procvičování nebo test se otevírá stejně jako povinné, ale jeho splnění nic dalšího neodemyká. Pokud lektor v modulu žádný povinný krok daného druhu nemá, nic tě nezastaví.

### Pokusy

- Každé spuštění testu je jeden pokus. Pokus skončí jako **splněný**, nebo **nesplněný**.
- Počet pokusů není omezený. Po nesplněném pokusu můžeš spustit nový.
- Rozpracovaný můžeš mít vždy jen jeden pokus na test. Když stránku zavřeš, po návratu pokračuješ tam, kde jsi skončil.
- Rozpracovaný pokus můžeš vzdát a začít znovu.
- Výsledek je skóre od 0 do 100. Zda je pokus splněný, určuje pravidlo konkrétního testu.
- Stačí jeden splněný pokus. Pozdější nesplněný pokus ti ho nevezme.

### Dokončení modulu a kurzu

Modul je hotový, když máš splněné všechny jeho povinné testy. Kurz je hotový, když máš hotové všechny moduly a případný povinný závěrečný test. Datum dokončení kurzu se zapíše jednou a už se nemění.

### Druhy testů

- **Vstupní test** – dvě otázky s výběrem a jedna otevřená. Viz [vstupní test](pretest/wiki.md).
- **Uzavřené otázky** – výběr jedné správné možnosti, otázky píše lektor. Viz [uzavřené otázky](closed_questions/wiki.md).
- **Uzavřené otázky od AI** – stejný princip, otázky ale připraví AI z obsahu modulu.
- **Otevřená otázka s AI** – odpovídáš vlastními slovy a AI tvou odpověď ohodnotí.
- **Sokratovský dialog** – AI s tebou vede rozhovor a návodnými otázkami tě vede k pochopení.

U procvičování s AI si můžeš při spuštění zvolit, že AI bude psát stylem, který máš nastavený v profilu.

## Co uvidí student

- U každého modulu kroky v pořadí a které z nich jsou zamčené.
- Při testu vždy jednu otázku. Po odpovědi hned zjistí, jestli byla správně. Kde odpověď hodnotí AI, dostane i krátkou zpětnou vazbu.
- Na konci skóre a jestli test splnil.
- Historii všech svých pokusů v kurzu, i u testů, které lektor mezitím odebral.

## Co uvidí lektor

- Seznam testů a procvičování svého kurzu, i těch vypnutých.
- U každého testu, jestli je zapnutý a jestli je povinný.
- Nastavení testu včetně správných odpovědí.

Lektor může testy přidávat, měnit a odebírat jen ve fázi úprav kurzu. Po odeslání ke schválení se testy měnit nedají. Vstupní test z generátoru kurzu odebrat ani vypnout nejde, lektor mění jen znění jeho otázek.

## Časté otázky

- **Proč nejde spustit procvičování?** Nejdřív musíš splnit vstupní test modulu.
- **Proč nejde spustit test modulu?** Musíš mít splněný vstupní test a povinné procvičování modulu.
- **Proč nejde spustit závěrečný test kurzu?** Musíš mít splněné povinné testy všech modulů.
- **Proč nejde spustit vůbec žádný test?** Nejsi v kurzu zapsaný, nebo kurz zatím není schválený a zveřejněný. Případně lektor test dočasně vypnul.
- **Rozpracovaný test mi zmizel. Proč?** Lektor test mezitím upravil nebo odebral. Rozpracované pokusy se v tu chvíli ukončí, abys nedokončoval test podle starého zadání. Spusť ho znovu.
- **Kolikrát můžu test opakovat?** Kolikrát chceš.
- **Nesouhlasím s hodnocením. Co s tím?** Založ ticket k modulu a popiš, s čím nesouhlasíš.
- **Lektor: proč nejde test upravit?** Kurz už není ve fázi úprav. Testy jdou měnit jen u konceptu, vygenerovaného nebo upravovaného kurzu.
- **Lektor: proč nejde vstupní test odebrat?** Vstupní test je pevná součást modulu. Upravit jde jen znění jeho otázek.

## Technické detaily

Endpointy, stavy, oprávnění a přesná pravidla jsou v [README](README.md).
