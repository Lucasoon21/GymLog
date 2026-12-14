# GymLog 0.3.0

GymLog to dziennik siłowni. Możesz przygotować plan, prowadzić trening na żywo i sprawdzać, jak rosną ciężary oraz objętość.

## Uruchomienie bez instalacji

Pobierz plik [`GymLog.html`](GymLog.html) z repozytorium i otwórz go w Chrome lub Edge. Cała aplikacja mieści się w tym pliku. Zostaw plik pod tą samą nazwą i w tym samym folderze, żeby przeglądarka mogła odnaleźć lokalny zapis. Jeśli używasz już wersji z localhost, przenieś dane przez **Pobierz kopię JSON** i **Wczytaj kopię**. Znajdziesz je w **Profilu**, na telefonie w **Profil → Ustawienia**.

## Uruchomienie projektu i instalacja PWA

1. Sklonuj repozytorium przez `git clone https://github.com/Lucasoon21/GymLog.git` lub pobierz je przez **Code → Download ZIP**. Otwórz terminal w katalogu zawierającym `package.json`.
2. Uruchom `npm start` z Node.js 20 lub nowszym. Projekt nie wymaga instalowania paczek.
3. Otwórz [GymLog](http://127.0.0.1:4173/).

Alternatywnie wystarczy uruchomić `node server.mjs`. Port możesz zmienić zmienną środowiskową `GYMLOG_PORT`. Adres localhost działa na komputerze, na którym działa serwer. W przypadku aktualizacji starszej PWA zamknij wszystkie jej karty, uruchom ponownie aplikację i odśwież stronę, aby przeglądarka mogła uruchomić nową wersję pamięci offline.

### Podgląd na telefonie przez Wi-Fi

Podłącz telefon i komputer do tej samej zaufanej sieci Wi-Fi. W PowerShell w folderze projektu sprawdź adres IPv4 karty Wi-Fi poleceniem `ipconfig`. Wstaw swój adres w miejsce przykładowego i uruchom serwer w nowym oknie PowerShell.

```powershell
$env:GYMLOG_HOST = '192.168.1.223'
$env:GYMLOG_SYNC_KEY = ''
npm.cmd start
```

Na telefonie otwórz `http://192.168.1.223:4173/`, używając tego samego adresu IPv4. Pozostaw okno terminala otwarte do końca testów. Skrót Ctrl+C zatrzyma serwer. Polecenie `npm.cmd` działa również wtedy, gdy PowerShell blokuje skrypt `npm.ps1`.

Ten podgląd przez HTTP udostępnia aplikację w sieci lokalnej. Dane treningowe pozostają w przeglądarce telefonu. Do testów instalacji PWA, trybu offline i synchronizacji na telefonie użyj HTTPS.

### HTTPS bez dodatkowego serwera proxy

Jeśli masz certyfikat w formacie PEM dla adresu używanego na telefonie oraz odpowiadający mu klucz prywatny, możesz uruchomić HTTPS bezpośrednio w Node. Przechowuj oba pliki poza katalogiem projektu. Przykład w PowerShell zakłada, że certyfikat obejmuje podany adres IP i telefon ufa jego wystawcy.

```powershell
$env:GYMLOG_HOST = '192.168.1.223'
$env:GYMLOG_PORT = '4443'
$env:GYMLOG_TLS_CERT = 'C:\certyfikaty\gymlog-chain.pem'
$env:GYMLOG_TLS_KEY = 'C:\certyfikaty\gymlog-key.pem'
npm.cmd start
```

Otwórz `https://192.168.1.223:4443/` z odpowiednim adresem. Jeśli przeglądarka ostrzega o certyfikacie, sprawdź jego nazwę i wystawcę. Przed zmianą adresu wykonaj kopię JSON, bo HTTP i HTTPS mają osobne zapisy. Bez obu zmiennych TLS serwer używa HTTP. Podanie tylko jednej zatrzymuje start.

## Pierwszy trening

Mobilne przejścia między widokami i animacje okien respektują systemowe ustawienie ograniczenia ruchu.

Po pobiciu poprzedniego rekordu ciężaru zobaczysz nazwę ćwiczenia, wynik i różnicę w kilogramach. GymLog uwzględnia najcięższą zaliczoną serię roboczą danego ćwiczenia w całej sesji. Pierwszy wynik stanowi punkt odniesienia. Podsumowanie porównuje wynik z wcześniejszymi treningami.

**Zmień kolejność** otwiera listę ćwiczeń bieżącej sesji. Strzałki przenoszą ćwiczenie wraz z jego seriami. Zmiany zapisują się od razu i nie modyfikują szablonu. **Gotowe** przywraca widok treningu.

Strzałka w lewym górnym rogu treningu na telefonie otwiera okno wyjścia. **Zapisz i wyjdź** zachowuje aktywną sesję. Jeśli chcesz zatrzymać czas, przed wyjściem dotknij **Na żywo**. Odrzucenie treningu wymaga dodatkowego potwierdzenia.

Dotknij czasu przerwy, aby otworzyć minutnik. **Wstrzymaj** zatrzymuje tylko przerwę, również po odświeżeniu. **Wróć do serii** zamyka ekran bez wyłączania minutnika.

W **Dzisiaj → Własny trening → Rozpocznij** wybierzesz inny szablon lub pustą sesję. Dotknięcie nazwy gotowego szablonu na tym ekranie rozpoczyna trening. W zakładce **Treningi** nazwa otwiera edytor.

Na telefonie **Dzisiaj** pokazuje następny trening, tydzień i ostatni zapis. Wybierz **Zmień cel**, aby ustawić liczbę treningów na tydzień. Domyślny cel to 3. Zakładki **Treningi** i **Postępy** odpowiadają widokom **Plany** i **Progres** na komputerze.

Podczas treningu na telefonie dotknij ćwiczenia, aby rozwinąć jego serie. Przycisk informacyjny otwiera technikę i historię serii, a menu z trzema kropkami pozwala ustawić przerwę lub usunąć ćwiczenie. Dotknij **Na żywo**, aby wstrzymać licznik.

Ołówek przy serii na telefonie otwiera edytor ciężaru, powtórzeń i rodzaju serii. Zmiana zaliczonej serii zachowuje jej status i nie uruchamia ponownie minutnika. **Dodaj serię** otwiera formularz z ostatnimi wartościami. Przycisk **+** obok liczby serii od razu dodaje wiersz.

Na telefonie otwórz ćwiczenie i dotknij ikony skupienia obok ustawień. Tryb skupienia pokazuje jedno ćwiczenie, jego pozycję w treningu i przycisk **Następne**. Ponowne dotknięcie ikony przywraca listę z rozwiniętym bieżącym ćwiczeniem.

1. Kliknij **Plany → Nowy plan** albo wybierz jeden z dwóch gotowych planów.
2. Dodaj ćwiczenia i ustaw liczbę serii oraz długość przerwy.
3. Kliknij **Rozpocznij**, wpisz ciężar i powtórzenia, a następnie zaznacz wykonaną serię przyciskiem z haczykiem. W przypadku ćwiczeń z własnym ciężarem w polu kg możesz wpisać 0.
4. Kliknij **Zakończ → Zapisz trening**. W historii znajdziesz podsumowanie zapisanych serii. W zakładce **Progres** otworzysz wykresy ćwiczeń i ustawisz cele obciążenia.

Bieżąca sesja zapisuje się po każdej edycji. Możesz wyjść na ekran startowy, zamknąć kartę i wrócić do treningu w tej samej przeglądarce. **Zakończ** zapisuje wyłącznie zaliczone serie. Możesz też powtórzyć sesję z wartościami z historii albo skopiować jej układ do planu.

Kliknij numer serii, aby przełączyć jej rodzaj między **S** (seria robocza) i **R** (rozgrzewka). Historia i CSV zachowują oba rodzaje. Rekordy, wykresy i łączna objętość uwzględniają serie robocze, podobnie jak zapis treningu jako planu.

W **Profil → Ustawienia** możesz włączyć powiadomienia o końcu przerwy na tym urządzeniu. Wymagają zgody, aktywnego service workera i obsługującej je przeglądarki przez HTTPS lub localhost. Gdy karta jest widoczna, GymLog pokazuje komunikat w aplikacji. Gdy jest w tle, próbuje wysłać powiadomienie systemowe. Zamknięcie aplikacji albo uśpienie karty może uniemożliwić alert. Powiadomienia starsze niż minutę są pomijane.

Jeśli w Profilu włączysz automatyczny minutnik, odliczanie rozpocznie się po zaliczeniu serii. Cofnięcie zaliczenia pozostawia bieżące odliczanie i nie ponawia alertu o zakończonej przerwie.

**Wstrzymaj trening** zatrzymuje licznik sesji i kończy rozpoczętą przerwę. Pauza zostaje zapisana także po zamknięciu karty. Użyj **Wznów trening**, aby dalej liczyć czas. Zapisany czas treningu pomija wszystkie pauzy.

Katalog zawiera 24 ćwiczenia z krótkimi opisami lub instrukcjami techniki. Osiem ćwiczeń z gotowych planów ma mapy mięśni i animowane schematy. W bibliotece możesz dodać własne pozycje i korzystać z filtrów, ulubionych oraz ostatnio używanych ćwiczeń.

Otwórz własne ćwiczenie w bibliotece, aby zmienić jego nazwę, partię mięśniową, sprzęt lub opis. **Przenieś do archiwum** ukrywa ćwiczenie w zwykłej bibliotece i przy dodawaniu nowych pozycji. Treningi, wyniki i istniejące plany nadal odwołują się do tego ćwiczenia. Aby je przywrócić, otwórz **Archiwum** w bibliotece i wybierz **Przywróć ćwiczenie**.

## Harmonogram i cele planu

Na telefonie otwórz **Treningi**. Plus u góry tworzy szablon, nazwa otwiera edytor, a przycisk ▶ rozpoczyna trening. Pod **•••** znajdziesz kopiowanie i usuwanie. Kopie danych i synchronizacja są w **Profil → Ustawienia**.

W zakładce **Plany → Harmonogram** kliknij dzień tygodnia i przypisz do niego plan. Ustawienie powtarza się co tydzień. Kalendarz pokazuje zapisane treningi, a licznik zalicza dzień, gdy w danym dniu zapisana została sesja z przypisanego planu. W dniu z przypisanym planem ekran startowy wyświetli go jako pierwszy.

W sekcji **Przypomnienia** wybierz godzinę i pobierz plik .ics. Zaimportuj go do kalendarza na telefonie lub komputerze i sprawdź, czy kalendarz włączył alert przy rozpoczęciu wydarzenia. Każdy zaplanowany dzień ma cykl tygodniowy o wybranej godzinie lokalnej. Kalendarz może wyświetlać powiadomienia przy zamkniętym GymLog. Po zmianie planu lub godziny zastąp zaimportowane wydarzenia nowym eksportem.

W edytorze planu możesz określić dla ćwiczenia liczbę serii, cel powtórzeń i opcjonalny ciężar startowy. Aplikacja podpowiada wartości z ostatniego zapisu tego ćwiczenia, a w seriach bez wcześniejszego wyniku korzysta z wartości z planu. Cel powtórzeń jest widoczny podczas sesji.

Pole **Przerwa (s)** przy ćwiczeniu w planie ustawia czas automatycznego minutnika po zaliczeniu jego serii. W trakcie treningu możesz zmienić ten czas przyciskiem **Ustaw przerwę** na karcie ćwiczenia. Puste pole używa przerwy planu lub sesji, a 0 wyłącza automatyczną przerwę dla tego ćwiczenia.

Na telefonie **Zakończ** otwiera podsumowanie przed zapisem. Sprawdź zaliczone serie i objętość, po czym wybierz **Zapisz trening** lub wróć do edycji.

## Praca z historią

Na telefonie **Historia** i **Postępy** pokazują objętość serii roboczych z 7 lub 30 dni, włącznie z dzisiejszym dniem. Dotknij słupka, aby odczytać zakres dat i liczbę kilogramów. Filtry historii dotyczą listy i eksportu CSV. Wykres zawsze obejmuje wszystkie treningi z wybranego okresu.

- **Historia → Dodaj trening z datą** pozwala wpisać wcześniejszy trening i powiązać go z planem.
- **Plany → Harmonogram → Dodaj trening** otwiera formularz z wybraną datą i przypisanym planem. Po zapisie wrócisz do tego samego dnia, a trening zaliczy plan, jeśli powiązanie odpowiada harmonogramowi.
- Gdy formularz ma powiązany plan i pustą listę ćwiczeń, kliknij **Wczytaj ćwiczenia z planu**. GymLog skopiuje kolejność ćwiczeń i liczbę serii. Ciężar i powtórzenia wpisz z wykonanego treningu.
- Otwórz zapis i wybierz **Edytuj trening**, aby poprawić datę, nazwę, powiązany plan, notatkę, ćwiczenia lub serie. Po zapisie statystyki, wykresy i harmonogram uwzględnią nowe dane.
- Gdy otworzysz trening z harmonogramu, przycisk **Harmonogram** w podsumowaniu wróci do wybranego dnia także po edycji. Usunięcie treningu wraca do tego dnia od razu.
- W historii możesz połączyć wyszukiwanie po nazwie treningu lub ćwiczeniu z filtrami okresu i planu. Opcja **Bez planu** pokazuje treningi niezwiązane z planem, a **Usunięte plany** odszukuje wpisy po usunięciu powiązanego planu. Lista pokazuje do 25 treningów na stronie. **Eksportuj wyniki CSV** pobiera wszystkie wpisy pasujące do filtrów. Do przywracania danych użyj kopii JSON.
- W szczegółach ćwiczenia starsze wyniki znajdziesz pod strzałkami przy wykresie, gdy ćwiczenie ma ponad 12 zapisanych sesji.
- W widoku **Progres** liczba sesji, ostatnia data i rekord dla każdego ćwiczenia są obliczane w jednym przebiegu historii. Kilka bloków tego samego ćwiczenia w treningu liczy się jako jedna sesja.

## Dane i instalacja

Wersja 0.3.0 jest aplikacją webową PWA działającą lokalnie. Dane należą do konkretnej przeglądarki i adresu aplikacji. Zmiana portu, otwarcie na drugim urządzeniu lub tryb prywatny oznacza osobny zestaw danych. W **Profilu** możesz pobrać i wczytać kopię JSON.

W **Profil → Ustawienia → GymLog na telefonie** sprawdzisz stan przygotowania trybu offline i dostępność aktualizacji. Jeśli przeglądarka udostępni instalację, pojawi się przycisk **Zainstaluj GymLog**.

Service worker przygotowuje aplikację do trybu offline po pierwszym poprawnym otwarciu przez localhost lub HTTPS. Do instalacji na telefonie udostępnij katalog `public` przez HTTPS, otwórz go w przeglądarce telefonu i wybierz dodanie do ekranu głównego lub instalację w menu. Dźwięk minutnika działa w otwartej aplikacji, jeśli przeglądarka zezwoliła na odtwarzanie dźwięku. Dane założone w starszej makiecie HTML i dane aplikacji mają osobne formaty.

## Synchronizacja telefonu i komputera

1. Uruchom jeden wspólny serwer GymLog przez `npm start` z ustawioną zmienną `GYMLOG_SYNC_KEY`. Wygeneruj losowy klucz poleceniem `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` i zachowaj go prywatnie.
2. Udostępnij serwer pod wspólnym adresem HTTPS przez wbudowaną obsługę TLS lub odwrotne proxy kierujące cały ruch GymLog do serwera Node. Proxy powinno przesyłać nagłówki `Authorization` i `If-Match`. Na tym samym komputerze możesz też użyć localhost. Synchronizacja wymaga uruchomionego serwera Node.
3. Na urządzeniu z dotychczasową historią otwórz **Profil** (na telefonie **Profil → Ustawienia**), wpisz klucz i kliknij **Synchronizuj**. Jeśli historia jest zapisana pod innym adresem lub w samodzielnym HTML, najpierw przenieś ją przez kopię JSON. Na drugim urządzeniu otwórz ten sam adres i ponownie użyj przycisku **Synchronizuj**.
4. Po treningu użyj **Synchronizuj**, aby wysłać zmiany, a przed kontynuowaniem na drugim urządzeniu użyj tego przycisku, aby pobrać najnowszą kopię. Jeśli obie kopie zmieniły się niezależnie, GymLog poprosi o wybór, którą zachować. Przed wyborem możesz pobrać lokalną kopię JSON.

Serwer przechowuje jedną wspólną kopię o rozmiarze do 10 MB. Domyślna ścieżka `.gymlog-sync.json` jest wykluczona z Gita. Za pomocą `GYMLOG_SYNC_FILE` możesz wskazać plik w trwałym katalogu poza repozytorium. Używaj jednego procesu Node na plik i twórz kopie zapasowe. Każda osoba z kluczem ma dostęp do wspólnej historii i może ją zastąpić.

## Kod

`node --test` sprawdza m.in. uruchomienie HTTP i niepełną konfigurację TLS. Aby uwzględnić test HTTPS, przed uruchomieniem ustaw `GYMLOG_TEST_OPENSSL` na ścieżkę do OpenSSL 3. Test używa tymczasowego certyfikatu dla 127.0.0.1.

- `public/domain.js` – stan, walidacja kopii, dane treningu i statystyki. Harmonogram grupuje po dniach tylko treningi z wyświetlanego tygodnia.
- `public/journal.js` – edycja historii, filtry i eksport CSV.
- `public/catalog.js` – ćwiczenia i ilustracje techniki.
- `public/view.js` – widoki.
- `public/app.js` – nawigacja, formularze i zapis lokalny.
- `public/sw.js` – powłoka offline.
- `server.mjs` – lokalny serwer plików statycznych.
- `public/sync.js` i `sync-server.mjs` – synchronizacja kopii z kontrolą wersji.

## Wprowadzanie zmian

- Edytuj kod w `public/`. Po zmianie źródeł samodzielnej wersji uruchom `npm run build:html` i dołącz zaktualizowany `GymLog.html` do tego samego commitu.
- Po zmianie plików używanych w trybie offline zaktualizuj identyfikator pamięci podręcznej w `public/sw.js`.
- Przed commitem uruchom `npm test`. Aktualizuj README i powiązaną dokumentację, jeśli zmienia się obsługa aplikacji lub sposób pracy z projektem.
- Każdą zmianę zapisz w osobnym commicie z krótkim opisem.
