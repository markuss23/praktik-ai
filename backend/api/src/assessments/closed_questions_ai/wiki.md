# Uzavřené otázky generované AI

## K čemu to je

Krátký test, ve kterém vybíráš jednu správnou odpověď z několika možností. Otázky nepíše lektor ručně. Vytvoří je AI ze studijního textu modulu, nebo celého kurzu.

Díky tomu dostane každý student a každý pokus jinou sadu otázek. Test tak ověřuje, jestli látce rozumíš, ne jestli si pamatuješ odpovědi z minula.

## Kdo co dělá

- **Student** test spustí a odpovídá na otázky jednu po druhé.
- **Lektor** test připojí ke kurzu a nastaví, kolik otázek AI vytvoří, kolik pokusů má student na otázku a kolik otázek je potřeba zvládnout.

## Kde se používá

- **Procvičování** v modulu. Slouží k tréninku po přečtení studijního textu.
- **Test modulu.** Ověří, že modul zvládáš. Otevře se po vstupním testu a procvičování.
- **Závěrečný test kurzu.** Otázky se tvoří z látky všech modulů kurzu.

## Jak to funguje

1. **Start.** Po spuštění AI připraví sadu otázek ze studijního textu. Chvíli to trvá. Výchozí počet je 5 otázek, lektor může nastavit 1 až 20.
2. **Otázky po jedné.** Vidíš vždy jen jednu otázku a její možnosti. Každá otázka má právě jednu správnou odpověď.
3. **Pokusy.** Na každou otázku máš několik pokusů, výchozí jsou 3. Když se spleteš a pokusy ti zbývají, dostaneš stejnou otázku znovu.
4. **Další otázka.** Když odpovíš správně, otázka se počítá jako zvládnutá. Když vyčerpáš pokusy, jde se dál a otázka se nepočítá.
5. **Výsledek.** Po poslední otázce se spočítá, jakou část otázek jsi zvládl. Výchozí hranice pro splnění jsou tři čtvrtiny otázek.

Vyhodnocení odpovědí už AI nedělá. Správnou odpověď určila při tvorbě otázky, takže hodnocení je jednoznačné.

## Co uvidí student

- Text aktuální otázky a nabízené možnosti.
- Po odpovědi, jestli byla správná.
- Na konci skóre od 0 do 100 a informaci, jestli je test splněný.
- V historii své dřívější pokusy a jejich výsledky.

## Časté otázky

- **Proč mám jiné otázky než spolužák?** AI tvoří novou sadu pro každý pokus. Všechny otázky ale vycházejí ze stejného studijního textu.
- **Kolikrát můžu test opakovat?** Kolikrát chceš. Každé nové spuštění přinese nové otázky. Pro splnění stačí jeden úspěšný pokus.
- **Proč mám méně otázek, než lektor nastavil?** AI občas vytvoří otázku, která nesplňuje pravidla. Taková otázka se vyřadí a skóre se počítá z těch, které zbyly.
- **Proč nejde test spustit?** Nejsi v kurzu zapsaný, test je vypnutý, nebo jsi ještě nesplnil předchozí krok modulu. Test také nejde spustit, když modul nemá žádný studijní text.
- **Proč mi rozjetý test zmizel?** Lektor změnil nastavení testu. Spusť ho znovu, dostaneš novou sadu otázek.
- **Myslím si, že otázka je špatně. Co s tím?** Založ ticket k modulu. Lektor ho uvidí a může reagovat.

## Technické detaily

Nastavení, průběh a přesná pravidla jsou v [README](README.md).
