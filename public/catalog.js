const icons={
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
edit:'<path d="m15 5 4 4M4 20l5-1L21 7a2.83 2.83 0 0 0-4-4L5 15z"/>',logo:'<path d="M3 9v6m4-9v12m10-12v12m4-9v6M7 12h10"/>',home:'<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',plan:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 3v4m6-4v4M8 11h8m-8 5h5"/>',history:'<path d="M3 12a9 9 0 1 1 2.6 6.4M3 12V6m0 6h6m3-5v5l3 2"/>',chart:'<path d="M4 20h17M7 16v-4m5 4V8m5 8V4"/>',user:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',play:'<path d="m8 5 12 7-12 7z"/>',plus:'<path d="M12 5v14M5 12h14"/>',arrow:'<path d="m9 6 6 6-6 6"/>',back:'<path d="M20 12H4m7-7-7 7 7 7"/>',check:'<path d="m5 12 4 4L19 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',settings:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="#1a1d1b"/><circle cx="15" cy="12" r="2" fill="#1a1d1b"/><circle cx="10" cy="17" r="2" fill="#1a1d1b"/>',focus:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',heart:'<path d="M20.8 8.6c0 3.2-4.7 6.8-8.8 10-4.1-3.2-8.8-6.8-8.8-10a4.5 4.5 0 0 1 8.8-1 4.5 4.5 0 0 1 8.8 1z"/>',trophy:'<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H5v2a3 3 0 0 0 3 3m8-5h3v2a3 3 0 0 1-3 3m-4 3v5m-4 1h8"/>',up:'<path d="m5 15 7-7 7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',signal:'<path d="M3 19v-3m5 3v-6m5 6V9m5 10V5"/>',battery:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M22 10v4M6 10h10v4H6z" fill="currentColor"/>',cursor:'<path d="M4 4l16 7-7 2-2 7z"/>',bell:'<path d="M5 17h14l-2-3V9A5 5 0 0 0 7 9v5zM10 20h4"/>',offline:'<path d="M4 11a11 11 0 0 1 16 0M7 14a7 7 0 0 1 10 0m-7 3a3 3 0 0 1 4 0m-2 3h.01"/>',alert:'<path d="M12 8v5m0 4h.01"/><circle cx="12" cy="12" r="9"/>',trash:'<path d="M4 7h16m-13 0 1 13h8l1-13M9 7V4h6v3m-5 3v6m4-6v6"/>'};
export const ic=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(icons[name]||'')+'</svg>';
export const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);

const technique={
bench:{main:'Klatka piersiowa',assist:'Przednie barki, triceps',zones:['chest'],support:['frontShoulder','triceps'],steps:['Połóż się na płaskiej ławce, oprzyj stopy o podłoże i ustabilizuj łopatki.','Opuść sztangę w kontrolowany sposób do dolnej części klatki.','Wyciśnij sztangę, utrzymując stopy i pośladki w oparciu.'],gear:'bench',poses:[[[42,73],[57,76],[94,82],[112,88],[109,115],[121,116],[69,103],[62,66]],[[42,73],[57,76],[94,82],[112,88],[109,115],[121,116],[60,47],[61,22]]]},
row:{main:'Najszerszy grzbietu, środek pleców',assist:'Biceps, tylne barki',zones:['lats','back'],support:['biceps','rearShoulder'],steps:['Oprzyj dłoń i kolano o ławkę. W drugiej dłoni trzymaj hantlę pod barkiem.','Pociągnij łokieć w stronę biodra, utrzymując tułów w stabilnej pozycji.','Opuść hantlę z kontrolą, a po serii zmień stronę.'],gear:'row',poses:[[[47,50],[60,58],[102,63],[85,87],[109,89],[114,90],[61,79],[63,104]],[[47,50],[60,58],[102,63],[85,87],[109,89],[114,90],[91,41],[96,67]]]},
shoulder:{main:'Mięśnie naramienne',assist:'Triceps',zones:['frontShoulder','rearShoulder'],support:['triceps'],steps:['Usiądź stabilnie i ustaw hantle na wysokości barków.','Wyciśnij hantle nad głowę, utrzymując żebra nad miednicą.','Opuść hantle do wysokości barków z kontrolą.'],gear:'seat',front:true,poses:[[[75,51],[66,67],[75,96],[61,104],[58,117],[51,118],[47,73],[47,55]],[[75,51],[66,67],[75,96],[61,104],[58,117],[51,118],[58,43],[60,24]]]},
pull:{main:'Najszerszy grzbietu',assist:'Biceps, środek pleców',zones:['lats'],support:['back','biceps'],steps:['Usiądź pod wyciągiem i oprzyj uda pod wałkiem. Chwyć drążek nad głową.','Prowadź łokcie w dół, ściągając drążek w stronę górnej części klatki.','Pozwól ramionom wyprostować się w kontrolowanym tempie.'],gear:'pulley',front:true,poses:[[[75,58],[64,72],[75,100],[61,103],[57,118],[52,119],[57,47],[52,25]],[[75,58],[64,72],[75,100],[61,103],[57,118],[52,119],[48,82],[52,61]]]},
dip:{main:'Triceps',assist:'Mięśnie przedramion',zones:['triceps'],support:['forearms'],steps:['Stań przed górnym wyciągiem. Ustaw łokcie blisko tułowia.','Wyprostuj łokcie, kierując uchwyt w dół i utrzymując ramiona stabilnie.','Wróć do pozycji wyjściowej powoli, zginając łokcie.'],gear:'cable',poses:[[[79,33],[78,49],[77,78],[76,99],[73,117],[88,118],[78,71],[101,68]],[[79,33],[78,49],[77,78],[76,99],[73,117],[88,118],[78,71],[83,93]]]},
squat:{main:'Czworogłowe uda, pośladki',assist:'Przywodziciele, tył uda',zones:['quads','glutes'],support:['hamstrings','adductors'],steps:['Oprzyj sztangę na górnej części pleców i ustaw stopy stabilnie.','Zegnij biodra i kolana, utrzymując kolana w kierunku palców stóp.','Wstań, naciskając całą stopą na podłoże.'],gear:'rack',poses:[[[79,29],[75,43],[73,75],[75,96],[74,117],[89,118],[62,54],[66,41]],[[86,48],[79,60],[64,90],[94,94],[77,117],[92,118],[67,65],[70,55]]]},
rdl:{main:'Tył uda, pośladki',assist:'Prostowniki grzbietu',zones:['hamstrings','glutes'],support:['lowerBack'],steps:['Stań ze sztangą przy udach i lekko ugnij kolana.','Cofnij biodra, prowadząc sztangę blisko nóg.','Gdy poczujesz napięcie z tyłu uda, wyprostuj biodra i wróć do stania.'],gear:'floor',poses:[[[77,30],[75,47],[72,75],[76,96],[73,117],[88,118],[77,65],[80,85]],[[108,65],[95,70],[61,80],[72,98],[73,117],[88,118],[96,87],[96,104]]]},
leg:{main:'Czworogłowe uda, pośladki',assist:'Tył uda, przywodziciele',zones:['quads','glutes'],support:['hamstrings','adductors'],steps:['Oprzyj plecy o siedzisko i ustaw całe stopy na platformie.','Wypchnij platformę, prowadząc kolana w kierunku palców.','Zegnij kolana z kontrolą, utrzymując biodra na siedzisku.'],gear:'sled',poses:[[[44,64],[49,79],[66,103],[91,69],[113,79],[119,67],[56,94],[67,106]],[[44,64],[49,79],[66,103],[99,79],[130,55],[135,43],[56,94],[67,106]]]}
};
const diagram=(body,viewBox,label,style='')=>'<svg class="'+style+'" viewBox="'+viewBox+'" role="img" aria-label="'+esc(label)+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
const silhouette='M42 25Q49 29 57 25L60 32Q74 34 79 42L88 73L93 94L90 99L84 97L75 76L69 58L66 74L72 92L70 111L65 130L64 153L67 158Q64 163 55 161L52 154L51 131L50 107L49 107L46 131L45 154L42 161Q33 163 31 158L34 153L33 131L29 111L27 92L33 74L30 58L24 76L15 97L9 99L7 94L12 73L21 42Q25 34 40 32Z';
const musclePaths={
chest:'M27 44Q36 39 47 44L47 59Q36 60 28 54ZM53 44Q64 39 73 44L72 54Q64 60 53 59Z',
frontShoulder:'M23 41Q26 36 34 37L31 48L24 53L20 50ZM77 41Q74 36 66 37L69 48L76 53L80 50Z',
rearShoulder:'M22 42Q24 37 34 37L30 48L24 53L20 50ZM78 42Q76 37 66 37L70 48L76 53L80 50Z',
biceps:'M21 53L26 54L22 71L17 73L16 68ZM79 53L74 54L78 71L83 73L84 68Z',
triceps:'M22 51L27 54L23 71L17 72L16 67ZM78 51L73 54L77 71L83 72L84 67Z',
forearms:'M17 76L21 76L14 94L10 94ZM83 76L79 76L86 94L90 94Z',
quads:'M30 90Q34 87 46 95L45 115L39 126L34 119ZM70 90Q66 87 54 95L55 115L61 126L66 119Z',
adductors:'M42 88L48 92L46 113L42 111ZM58 88L52 92L54 113L58 111Z',
glutes:'M32 77Q40 73 48 81L48 96Q39 101 30 93ZM68 77Q60 73 52 81L52 96Q61 101 70 93Z',
hamstrings:'M31 98Q37 102 46 97L45 117L38 128L34 120ZM69 98Q63 102 54 97L55 117L62 128L66 120Z',
lats:'M28 52Q34 61 47 65L43 78L34 74ZM72 52Q66 61 53 65L57 78L66 74Z',
back:'M35 39L47 35L46 62L34 55L29 47ZM65 39L53 35L54 62L66 55L71 47Z',
lowerBack:'M47 61L49 64L47 78L42 80L43 73ZM53 61L51 64L53 78L58 80L57 73Z'};
const backZones=new Set(['lats','back','lowerBack','triceps','rearShoulder','hamstrings','glutes']);
function muscleMap(info,back){
  const paths=(zones,color)=>zones.filter(zone=>backZones.has(zone)===back||(zone==='forearms'&&back)).map(zone=>'<path d="'+musclePaths[zone]+'" fill="'+color+'"/>').join('');
  return diagram('<path d="'+silhouette+'" fill="#36443b" stroke="#64756a" stroke-width="1"/><ellipse cx="50" cy="15" rx="9" ry="12" fill="#36443b" stroke="#64756a"/><path d="'+(back?'M50 32v46m-19 6q19-8 38 0':'M50 39v38m-10-12h20m-18 7h16')+'" fill="none" stroke="#65766a" stroke-width=".8"/>'+paths(info.support,'#759c66')+paths(info.zones,'#acf27d'),'0 0 100 165',back?'Mapa mięśni — tył':'Mapa mięśni — przód','muscle-figure');
}
const apparatus={
bench:'M24 89h77M35 90l-4 26m61-26 7 26M28 116h14m51 0h14M21 23v66m0-60h13',
row:'M47 89h73M58 90l-4 28m55-28 5 28',
seat:'M76 98h36m-12 0V58m-4 41v20m-14-1h28',
pulley:'M22 115V12h53M75 12v7m-17 84h34m-17 0v15',
cable:'M124 117V16h-13m13 101h-18',
rack:'M25 117V29h12m-12 14h13m93 74V29h-12m12 14h-13',
floor:'',
sled:'M105 87l37-31m-34 40 37-31M46 63l-9 10 24 31h20m-23 0-5 14M107 53l17-27'};
const poly=(points,classes)=>'<polyline class="'+classes+'" points="'+points.map(point=>point.join(',')).join(' ')+'"/>';
function motionArt(info,position){
  const [a,b]=info.poses;
  const [head,shoulder,hip,knee,ankle,foot,elbow,hand]=a.map((point,i)=>point.map((n,j)=>n+(b[i][j]-n)*position));
  const front=info.front;
  const right=point=>[150-point[0],point[1]];
  const leg=[hip,knee,ankle,foot],arm=[shoulder,elbow,hand];
  let gear='';
  if(['bench','rack','floor'].includes(info.gear)){
    const [x,y]=hand;
    const wide=info.gear==='bench'?20:17;
    gear='<path class="weights" d="M'+(x-wide)+' '+y+'h'+(wide*2)+'m-'+(wide-5)+' -6v12m-10-12v12"/>';
  }
  if(info.gear==='row'||info.gear==='seat'){
    gear=(front?[hand,right(hand)]:[hand]).map(([x,y])=>'<path class="weights" d="M'+(x-8)+' '+y+'h16m-14-4v8m12-8v8"/>').join('');
  }
  if(info.gear==='pulley')gear=poly([hand,right(hand)],'weights')+poly([[75,12],[75,hand[1]]],'cable');
  if(info.gear==='cable')gear=poly([[113,16],hand],'cable')+poly([[hand[0]-5,hand[1]+1],[hand[0]+5,hand[1]-1]],'weights');
  if(info.gear==='sled')gear=poly([[foot[0]-11,foot[1]+9],[foot[0]+9,foot[1]-14]],'weights');
  if(info.gear==='row')gear+=poly([[96,61],[88,89],[111,89]],'far')+poly([[57,57],[50,74],[51,87]],'far')+poly([[104,66],[118,98],[119,117],[129,117]],'far');
  const torso=front?[[75,head[1]+7],shoulder,[63,hip[1]-5],hip,[87,hip[1]-5],right(shoulder),[75,head[1]+7]]:[head,shoulder,hip];
  return '<path class="ground" d="M16 120h120"/><path class="apparatus" d="'+apparatus[info.gear]+'"/>'+
    poly(leg,'limb')+(front?poly(leg.map(right),'limb'):info.gear==='row'?'':poly(leg.map(([x,y],i)=>i?[x+6,y-2]:[x,y]),'far'))+
    poly(torso,front?'front-torso':'torso')+
    '<circle class="head" cx="'+head[0]+'" cy="'+head[1]+'" r="7"/>'+
    poly(arm,'limb active')+(front?poly(arm.map(right),'limb active'):'')+gear;
}

export { technique, muscleMap, motionArt, diagram, backZones };

export const builtIn = [
  ['bench', 'Wyciskanie sztangi', 'Klatka', 'Sztanga'],
  ['row', 'Wiosłowanie hantlą', 'Plecy', 'Hantle'],
  ['shoulder', 'Wyciskanie hantli nad głową', 'Barki', 'Hantle'],
  ['pull', 'Ściąganie drążka', 'Plecy', 'Wyciąg'],
  ['dip', 'Prostowanie ramion na wyciągu', 'Triceps', 'Wyciąg'],
  ['squat', 'Przysiad ze sztangą', 'Nogi', 'Sztanga'],
  ['rdl', 'Martwy ciąg rumuński', 'Nogi', 'Sztanga'],
  ['leg', 'Wypychanie na suwnicy', 'Nogi', 'Maszyna'],
  ['incline', 'Wyciskanie hantli na skosie', 'Klatka', 'Hantle', 'Ustaw ławkę pod niewielkim kątem. Opuszczaj hantle z kontrolą do wysokości klatki.'],
  ['fly', 'Rozpiętki na bramie', 'Klatka', 'Wyciąg', 'Zbliż dłonie przed tułowiem, zachowując lekkie ugięcie łokci.'],
  ['pushup', 'Pompki', 'Klatka', 'Masa ciała', 'Utrzymuj tułów w jednej linii. Opuść klatkę i odepchnij się od podłoża.'],
  ['pullup', 'Podciąganie', 'Plecy', 'Masa ciała', 'Prowadź łokcie w dół i opuść się z kontrolą.'],
  ['seatedrow', 'Wiosłowanie siedząc', 'Plecy', 'Wyciąg', 'Przyciągnij uchwyt w stronę brzucha przy stabilnym tułowiu.'],
  ['lateral', 'Unoszenie hantli bokiem', 'Barki', 'Hantle', 'Unieś ramiona na boki z lekko zgiętymi łokciami.'],
  ['facepull', 'Face pull', 'Barki', 'Wyciąg', 'Przyciągnij końce liny w stronę twarzy i wróć z kontrolą.'],
  ['curl', 'Uginanie ramion z hantlami', 'Biceps', 'Hantle', 'Zginaj łokcie bez kołysania tułowiem.'],
  ['hammer', 'Uginanie młotkowe', 'Biceps', 'Hantle', 'Trzymaj kciuki skierowane ku górze w czasie uginania ramion.'],
  ['ext', 'Prostowanie nóg', 'Nogi', 'Maszyna', 'Dopasuj siedzisko i kontroluj opuszczanie wałka.'],
  ['legcurl', 'Uginanie nóg', 'Nogi', 'Maszyna', 'Zegnij kolana, utrzymując biodra stabilnie na siedzisku.'],
  ['split', 'Przysiad bułgarski', 'Nogi', 'Hantle', 'Oprzyj tylną stopę na ławce i kontroluj ruch na nodze wykrocznej.'],
  ['hip', 'Hip thrust', 'Pośladki', 'Sztanga', 'Oprzyj górę pleców i wyprostuj biodra, utrzymując stabilny tułów.'],
  ['calf', 'Wspięcia na palce', 'Nogi', 'Maszyna', 'Unieś pięty i powoli wróć do pozycji wyjściowej.'],
  ['crunch', 'Spięcia brzucha', 'Brzuch', 'Masa ciała', 'Unieś łopatki, utrzymując głowę w naturalnym przedłużeniu szyi.'],
  ['cablecrunch', 'Spięcia brzucha na wyciągu', 'Brzuch', 'Wyciąg', 'Zbliż żebra w stronę miednicy, utrzymując uchwyt przy głowie.']
].map(([id, name, group, equipment, description = '']) => ({ id, name, group, equipment, description }));
export const builtInIds = builtIn.map(exercise => exercise.id);
