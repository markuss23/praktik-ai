# Číselníky (zařazení kurzů a materiálů)

## K čemu to je

Číselníky jsou pevné seznamy možností, ze kterých se vybírá při zařazení kurzu, modulu nebo materiálu ve veřejné databázi. Díky nim se kurzy dají třídit a filtrovat a všichni používají stejné pojmy.

Číselníky jsou veřejné. Vidí je i nepřihlášený návštěvník, třeba ve filtrech katalogu kurzů.

## Kdo co dělá

- **Student a návštěvník** podle číselníků filtruje kurzy a materiály.
- **Lektor** z číselníků vybírá při vytváření a úpravě kurzu a modulu.
- **Každý přihlášený** si v profilu volí styl, jakým s ním mluví AI mentor.
- **Správci platformy** číselníky udržují. Běžný uživatel je měnit nemůže.

## Co číselníky obsahují

- **Tematický blok.** Kontext (porozumění principům AI), Transformace a Aplikace (oborové kurzy).
- **Cílová skupina.** Akademik, student učitelství, mentor (fakultní učitel) a host.
- **Obor.** Školní předměty. Vybírá se jen u kurzů bloku Aplikace.
- **Povinnost.** Povinný, doporučený nebo volitelný kurz.
- **EQF úroveň.** Bakalářský, magisterský nebo doktorský stupeň podle Evropského rámce kvalifikací.
- **Level.** Jak velkou zkušenost s AI kurz předpokládá: vstupní, středně pokročilý, pokročilý.
- **Typ kurzu.** Obecný, oborový, průřezový, vstupní kurz skupiny nebo specializovaný.
- **Průřezový obor.** Témata napříč předměty, třeba AI gramotnost nebo etika.
- **Neurovědní princip.** Principy učení, ze kterých modul vychází.
- **Kompetence KRAUU.** Kompetenční rámec absolventa učitelství. Šest oblastí, každá s několika kompetencemi.
- **Bloomova úroveň.** Jak náročné myšlení kurz rozvíjí, od zapamatování po tvoření.
- **AI styl.** Čtyři osy: tón, informační hustota, forma výkladu a rétorické prostředky. Na každé ose jsou tři nastavení, jedno je výchozí.

## Jak to funguje

1. **Lektor vybírá ze seznamu.** Při vytváření kurzu nebo modulu nevypisuje hodnoty ručně, jen vybírá. Platforma ověří, že výběr existuje a dává smysl.
2. **Některé volby spolu souvisí.** Obor jde zadat jen u kurzu bloku Aplikace. Kurzy bloků Kontext a Transformace naopak potřebují aspoň jeden průřezový obor. U bloku Aplikace se průřezové obory nezadávají. Kurz může mít nejvýš tři průřezové obory.
3. **U kompetencí KRAUU se vybírají jen kompetence.** Oblast je jen nadpis, který kompetence seskupuje. Proto ji samotnou vybrat nejde.
4. **Vyřazená položka zmizí z nabídky.** Když správce položku vyřadí, už se nenabízí. Pořadí položek odpovídá rámci nebo kódu, takže je pokaždé stejné.

Pevné seznamy drží platformu jednotnou. Filtry pak fungují spolehlivě a statistiky se dají porovnávat napříč kurzy.

## Časté otázky

- **Proč nejde u kurzu vybrat obor?** Obor se zadává jen u kurzů bloku Aplikace. Nejdřív nastav blok.
- **Proč nejde kurz uložit bez průřezového oboru?** Kurzy bloků Kontext a Transformace ho vyžadují. Vyber aspoň jeden, nejvýš tři.
- **Proč nejde vybrat oblast KRAUU?** Vybírat jde jen konkrétní kompetence. Oblast je jejich skupina.
- **Chybí mi v seznamu možnost. Můžu ji přidat?** Ne, číselníky upravují jen správci platformy. Pokud ti něco chybí, napiš jim přes ticket.
- **Kde si změním styl AI mentora?** V profilu. Na každé ose vybereš jedno nastavení. Když nic nezměníš, platí výchozí.

## Technické detaily

Endpointy, oprávnění a přesná pravidla jsou v [README](README.md).
