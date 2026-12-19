// Dati finti per le prove: un agente di prova e una parte vera del catalogo (Mars, Ferrero, Sorbetteria),
// con le posizioni sul foglio di carico come nel database al 19/12/2026. Nessun nome di agenti veri.
(function(){
  const fam=[[1,'Mars',0],[2,'Ferrero',1],[3,'Impulso',2],[4,'Multipack',3],[5,'Sorbetteria',4],[6,'Linea Bimbo',5],[7,'Ristorazione',6],
    [8,'Asporto',7,true],[9,'Mantecato',8,true],[10,'Dessert Gelato',9],[11,'Dessert Past. Magrini',10],[12,'Dessert La Donatella',11],[13,'Fresystem',12],
    [14,'Sapori Veri G.M. Piccoli',13],[22,'Sfogliami',14],[15,'La Bomba',15],[16,'Ciambelloni',16],[17,'Catering',17],[18,'Altro',18],[19,'Varie',19],
    [20,'Golosità festive',20],[21,'Linea dolciaria',21,false,'dolciaria']]
    .map(([id,nome,ordine,sub,foglio])=>({id,nome,ordine,attiva:true,con_sottofamiglie:!!sub,foglio:foglio||null}));
  // [id, famiglia, nome, pagina, y, codice, x, larghezza, pz/ct, ct/strato, ct/pallet, ordine]
  const P=[
    [1,1,'bounty barra',0,811.08,'5106',42.5,59,24,30,450],[2,1,'mars barra',0,802.8,'5117',42.5,59,24,35,525],
    [3,1,'snickers barra',0,794.52,'5110',42.5,59,24,35,525],[4,1,'snickers stecco',0,786.24,'5124',42.5,59,20,19,228],
    [5,1,'twix',0,777.96,'5107',42.5,59,24,25,400],[6,1,'snickers PEANUT barra',0,769.6,'5108',42.5,59,24,35,525],
    [7,1,'snickers WHITE barra',0,761.4,'5109',42.5,59,24,35,525],
    [8,2,'kinder Bueno classic pz.20',1,190.08,'1373',43.5,61],[9,2,'kinder Bueno whithe pz.20',1,181.8,'1374',43.5,61],
    [10,2,'Rocher classic pz.20',1,173.52,'0036',43.5,61],[11,2,'Raffaello classic pz.20',1,165.24,'0011',43.5,61],
    [12,2,'Pocket coffee pz.30',1,156.96,'329',43.5,61],[13,2,'Kinder Milk Caramel pz.30',1,148.68,'094',43.5,61],
    [14,2,'Kinder chocolate pz.30',1,140.4,'328',43.5,61],[15,2,'Estathe limone pz.20',1,132.12,'1377',43.5,61],
    [16,2,'Estathe pesca pz.20',1,123.84,'1378',43.5,61],[17,2,'muffin nutella pz8 (x6 conf.)',1,115.56,'1465',43.5,61],
    [18,2,'Raffaello peach dream pz.20',1,107.28,'791',43.5,61],[19,2,'Ferrero Yogurette pz.30',1,99.0,'330',43.5,61],
    [20,2,'MILK Chocolate/Cream pz.20',1,90.72,'807',43.5,61],[21,2,'DARK Ciocc/Arancia pz.20',1,82.44,'805',43.5,61],
    [22,2,'White Choc & Pistacchio pz.20',1,74.16,'806',43.5,61],
    [113,5,'lemon frutto intero',0,173.52,'0861',42.5,59,12,12,120],[114,5,'lemon frutto meta',0,165.24,'2174',42.5,59,20,12,120],
    [115,5,'ananas baby',0,156.96,'1957',42.5,59,8,14,84],[116,5,'ananas metà',0,148.68,'1547',42.5,59,6,12,120],
    [117,5,'cocco frutto',0,140.4,'1074',42.5,59,15,12,120],[118,5,'sgroppino Lt.01',0,132.12,'0537',42.5,59,6,14,84],
    [119,5,'il "bacio" semifreddo',0,123.84,'4386',42.5,59,16,12,132]];
  const sez={1:'Mars',2:'Ferrero',5:'Sorbetteria'};
  const prodotti=P.map(([id,f,nome,pagina,y,codice,x,larghezza,pzct,ctstr,ctplt],i)=>({id,famiglia_id:f,nome,novita:false,pagina,y,ordine:i,attivo:true,sezione:sez[f],
    varianti:[Object.assign({x,nota:'',breve:'',codice,etichetta:'',larghezza,disponibile:true},pzct?{pzct,ctstr,ctplt}:{})]}));
  const utente={id:'u-prova',nome:'Rossi Mario',username:'RossiMario',ruolo:'agente',attivo:true,nome_stampa:'MARIO',cambio_password:false,
    magazzino:true,cataloghi:true,tema:null,icona:null,frasi:null,frasi_pos:0,vendite_dal:null,mexal_agente:'PROVA',mexal_magazzino:99,mexal_cartella:'prova',
    carico_raggruppato:false,csv_mexal:true,creato_il:'2026-10-01T08:00:00Z'};
  const doc=(id,titolo,categoria,ordine)=>({id,titolo,categoria,percorso:categoria.toLowerCase().replace(/[^a-z]+/g,'-')+'/'+id+'.pdf',ruoli:['agente','padroncino','concessionario'],ordine,caricato_il:'2026-12-01T08:00:00Z',pubblico:true});
  window.__DB={__utente:utente,utenti:[utente],famiglie:fam,prodotti,ordini:[],accessi:[],magazzino:[],movimenti:[],articoli:[],prezzi:[],codici_carico:[],cataloghi:[],
    impostazioni:[],
    documenti:[doc(1,'Certificazione IFS FOOD','Certificazioni & HACCP',0),doc(2,'Dichiarazione HACCP','Certificazioni & HACCP',1),
      doc(3,'Impulso','Depliant e cataloghi',0),doc(4,'Dessert','Depliant e cataloghi',1),doc(5,'Listino Esercente 2026','Moduli e listini',0)]};
})();
