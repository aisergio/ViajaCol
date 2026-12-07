import type { FeaturedGuide, Guide } from '@/features/guides/model/schema';

/**
 * Guía destacada del índice (spec 015, research D-11): es el cambio visible que se publica solo en esta
 * zona para demostrar el despliegue independiente y la restauración.
 */
export const FEATURED_GUIDE: FeaturedGuide = {
  region: 'pacifica',
  es: 'Temporada de ballenas: de julio a octubre las jorobadas llegan a parir en las bahías del Pacífico.',
  en: 'Whale season: from July to October humpback whales come to give birth in the Pacific bays.',
};

/**
 * Contenido propio de la zona guías (spec 015, research D-04): una guía práctica por región, en español e
 * inglés, y las fichas del catálogo que destaca cada una. Reglas en specs/015-guias/contracts/
 * contenido-guias.md: sin precios, horarios ni fechas exactas; las fechas de las fiestas viven en la ficha
 * de la zona de eventos. El orden es el de las regiones del catálogo.
 */
export const GUIDES: readonly Guide[] = [
  {
    region: 'caribe',
    es: {
      intro: [
        'El Caribe colombiano se vive a la orilla del mar y también tierra adentro: ciudades coloniales como Cartagena y Mompox, la Sierra Nevada de Santa Marta con sus pueblos indígenas y el desierto de La Guajira, donde el viento y la cultura wayuu marcan el paisaje.',
        'Es una región para ir sin prisa: el calor invita a recorrer temprano, descansar a mediodía y salir de nuevo cuando baja el sol, con cumbia y vallenato en cada plaza.',
      ],
      whenToGo: [
        'La temporada seca va de diciembre a abril: hay más sol, el mar está más tranquilo y es la época con más visitantes, sobre todo en diciembre, enero y Semana Santa.',
        'Entre septiembre y noviembre llueve más y la humedad es alta, aunque los aguaceros suelen ser cortos. En febrero o marzo, el Carnaval de Barranquilla llena hoteles y vuelos con meses de anticipación.',
      ],
      gettingThere: [
        'Cartagena, Barranquilla y Santa Marta tienen aeropuertos con vuelos directos desde Bogotá, Medellín y Cali; Riohacha, Valledupar y Montería completan la red. Entre las ciudades de la costa hay buses frecuentes por la Troncal del Caribe.',
        'A Mompox se llega por carretera o combinando carretera y lancha por el río Magdalena; al Cabo de la Vela, en vehículos 4x4 desde Riohacha o Uribia, porque los últimos tramos son caminos de desierto.',
      ],
      tips: [
        'Bebe agua con frecuencia y usa protector solar y sombrero: el sol del Caribe es fuerte todo el año.',
        'El Parque Tayrona cierra algunas semanas al año para su recuperación ecológica: revisa las fechas antes de ir.',
        'Para la Ciudad Perdida necesitas un operador autorizado y varios días de caminata; reserva con tiempo.',
        'En la Sierra Nevada y en La Guajira, pide permiso antes de fotografiar a las personas y respeta los territorios indígenas.',
      ],
    },
    en: {
      intro: [
        'The Colombian Caribbean is lived by the sea and inland too: colonial cities such as Cartagena and Mompox, the Sierra Nevada de Santa Marta with its Indigenous peoples and the La Guajira desert, where the wind and Wayuu culture shape the landscape.',
        'It is a region to enjoy without rushing: the heat invites you to explore early, rest at midday and head out again when the sun goes down, with cumbia and vallenato in every square.',
      ],
      whenToGo: [
        'The dry season runs from December to April: there is more sun, the sea is calmer and it is the busiest time, especially in December, January and Holy Week.',
        'From September to November it rains more and humidity is high, although downpours tend to be short. In February or March the Barranquilla Carnival fills hotels and flights months in advance.',
      ],
      gettingThere: [
        'Cartagena, Barranquilla and Santa Marta have airports with direct flights from Bogotá, Medellín and Cali; Riohacha, Valledupar and Montería complete the network. Frequent buses link the coastal cities along the Caribbean highway.',
        'Mompox is reached by road or by combining road and boat along the Magdalena River; Cabo de la Vela, in 4x4 vehicles from Riohacha or Uribia, because the last stretches are desert tracks.',
      ],
      tips: [
        'Drink water often and wear sunscreen and a hat: the Caribbean sun is strong all year round.',
        'Tayrona National Park closes for a few weeks each year to recover: check the dates before you go.',
        'The Lost City trek requires an authorized operator and several days of hiking; book ahead.',
        'In the Sierra Nevada and La Guajira, ask before photographing people and respect Indigenous territories.',
      ],
    },
    highlights: {
      sitios: [
        'ciudad-amurallada-de-cartagena',
        'parque-tayrona',
        'ciudad-perdida',
        'santa-cruz-de-mompox',
        'cabo-de-la-vela',
        'san-basilio-de-palenque',
      ],
      platos: ['arepa-de-huevo', 'arroz-con-coco', 'posta-negra-cartagenera'],
      experiencias: ['caminata-a-ciudad-perdida', 'aves-en-minca'],
      fiestas: [
        'carnaval-de-barranquilla',
        'festival-de-la-leyenda-vallenata',
        'fiestas-de-la-independencia-de-cartagena',
      ],
    },
  },
  {
    region: 'andina',
    es: {
      intro: [
        'La región Andina es el corazón poblado de Colombia: tres cordilleras con Bogotá, Medellín y Cali, el Eje Cafetero, pueblos coloniales y valles cálidos. En pocas horas se pasa del páramo frío a los cañones y a desiertos como la Tatacoa.',
        'Aquí está buena parte de la historia del país, del Parque Arqueológico de San Agustín a la Plaza de Bolívar, y una cocina de montaña que va del ajiaco a la bandeja paisa.',
      ],
      whenToGo: [
        'En los Andes no hay estaciones como tal: la temperatura depende de la altura. Los meses más secos suelen ser de diciembre a febrero y de junio a agosto; las lluvias se concentran en abril y mayo, y de octubre a noviembre.',
        'Diciembre, enero, Semana Santa y las vacaciones de mitad de año son temporada alta. En agosto, la Feria de las Flores llena Medellín, y a comienzos de enero el Carnaval de Negros y Blancos llena Pasto.',
      ],
      gettingThere: [
        'Los aeropuertos principales son El Dorado en Bogotá, el José María Córdova en Rionegro (para Medellín) y el Alfonso Bonilla Aragón en Palmira (para Cali). Pereira y Armenia tienen aeropuerto para llegar al Eje Cafetero.',
        'Una red de carreteras y de buses intermunicipales conecta casi todos los pueblos. A San Agustín y a la Tatacoa se llega por carretera desde Neiva, que también tiene aeropuerto.',
      ],
      tips: [
        'Lleva ropa por capas: en un mismo día puedes pasar del frío de la montaña al calor de los valles.',
        'En Bogotá, a unos 2.600 metros de altura, toma con calma el primer día: camina despacio y bebe agua.',
        'En el Eje Cafetero, los jeeps Willys son el transporte típico entre pueblos y veredas, como el valle de Cocora.',
        'Reserva con tiempo en temporada alta, sobre todo en diciembre, Semana Santa y durante las ferias.',
      ],
    },
    en: {
      intro: [
        "The Andean region is Colombia's populated heart: three mountain ranges with Bogotá, Medellín and Cali, the Coffee Region, colonial towns and warm valleys. In a few hours you go from cold páramo moorland to canyons and deserts such as the Tatacoa.",
        "Much of the country's history is here, from the San Agustín Archaeological Park to Plaza de Bolívar, along with mountain cooking that ranges from ajiaco to bandeja paisa.",
      ],
      whenToGo: [
        'The Andes have no real seasons: temperature depends on altitude. The driest months are usually December to February and June to August; rain concentrates in April and May, and from October to November.',
        "December, January, Holy Week and the mid-year holidays are high season. In August the Flower Festival fills Medellín, and in early January the Blacks and Whites' Carnival fills Pasto.",
      ],
      gettingThere: [
        'The main airports are El Dorado in Bogotá, José María Córdova in Rionegro (for Medellín) and Alfonso Bonilla Aragón in Palmira (for Cali). Pereira and Armenia have airports for the Coffee Region.',
        'A network of roads and intercity buses connects almost every town. San Agustín and the Tatacoa are reached by road from Neiva, which also has an airport.',
      ],
      tips: [
        'Pack layers: in a single day you can go from mountain cold to valley heat.',
        'In Bogotá, about 2,600 meters above sea level, take the first day easy: walk slowly and drink water.',
        'In the Coffee Region, Willys jeeps are the classic way to travel between towns and rural areas such as the Cocora Valley.',
        'Book ahead in high season, especially in December, Holy Week and during the fairs.',
      ],
    },
    highlights: {
      sitios: [
        'valle-de-cocora',
        'guatape-y-el-penol',
        'monserrate',
        'desierto-de-la-tatacoa',
        'parque-arqueologico-de-san-agustin',
      ],
      platos: ['ajiaco-santafereno', 'bandeja-paisa', 'tamal-tolimense'],
      experiencias: ['finca-cafetera', 'comuna-13', 'salsa-en-cali'],
      fiestas: ['feria-de-las-flores', 'carnaval-de-negros-y-blancos', 'feria-de-cali'],
    },
  },
  {
    region: 'pacifica',
    es: {
      intro: [
        'El Pacífico colombiano es selva húmeda que llega hasta el mar: playas oscuras, ríos, manglares y pueblos a los que solo se llega en avioneta o en lancha. Es una de las regiones más biodiversas y lluviosas del planeta.',
        'Su cultura afrocolombiana se escucha en la marimba y el currulao, y se prueba en una cocina de mariscos, coco y hierbas de azotea.',
      ],
      whenToGo: [
        'Llueve casi todo el año, así que la mejor época depende de lo que quieras ver. De julio a octubre llegan las ballenas jorobadas a parir en las bahías de Nuquí, Bahía Solano y Bahía Málaga.',
        'A comienzos de año suele llover algo menos, buena época para caminar por la selva y visitar las playas. Entre septiembre y octubre, Quibdó celebra las Fiestas de San Pacho.',
      ],
      gettingThere: [
        'No hay carreteras hasta la costa del Chocó: a Nuquí y Bahía Solano se llega en avioneta desde Medellín o Quibdó. Buenaventura, el gran puerto del Pacífico, está a unas horas por carretera desde Cali.',
        'Desde Buenaventura salen lanchas hacia Bahía Málaga y Juanchaco. A San Cipriano se llega en las «brujitas», carritos impulsados por motos sobre la antigua vía del tren.',
      ],
      tips: [
        'Lleva impermeable, repelente y ropa que se seque rápido; el calzado para el barro es tan útil como las sandalias.',
        'En las avionetas el equipaje es limitado: viaja liviano y confirma el peso permitido con la aerolínea.',
        'Lleva efectivo: fuera de Quibdó y Buenaventura hay pocos cajeros.',
        'Contrata guías y alojamientos de las comunidades locales: el turismo aquí es comunitario y sostiene la región.',
      ],
    },
    en: {
      intro: [
        'The Colombian Pacific is rainforest that reaches the sea: dark-sand beaches, rivers, mangroves and villages that can only be reached by small plane or boat. It is one of the most biodiverse and rainiest regions on the planet.',
        'Its Afro-Colombian culture can be heard in marimba and currulao music, and tasted in a cuisine of seafood, coconut and herbs grown in raised gardens.',
      ],
      whenToGo: [
        'It rains almost all year, so the best time depends on what you want to see. From July to October humpback whales arrive to give birth in the bays of Nuquí, Bahía Solano and Bahía Málaga.',
        'It usually rains a little less early in the year, a good time for jungle walks and beaches. In September and October, Quibdó celebrates the San Pacho Festival.',
      ],
      gettingThere: [
        'No roads reach the Chocó coast: Nuquí and Bahía Solano are reached by small plane from Medellín or Quibdó. Buenaventura, the great Pacific port, is a few hours by road from Cali.',
        'Boats leave Buenaventura for Bahía Málaga and Juanchaco. San Cipriano is reached on the "brujitas", small carts powered by motorbikes along the old railway line.',
      ],
      tips: [
        'Bring a raincoat, insect repellent and quick-dry clothes; shoes for mud are as useful as sandals.',
        'Luggage on small planes is limited: travel light and confirm the weight allowance with the airline.',
        'Carry cash: outside Quibdó and Buenaventura there are few ATMs.',
        'Hire local community guides and lodgings: tourism here is community-based and supports the region.',
      ],
    },
    highlights: {
      sitios: ['nuqui', 'parque-utria', 'bahia-malaga', 'san-cipriano'],
      platos: ['encocado-de-camaron', 'sancocho-de-pescado'],
      experiencias: ['avistamiento-de-ballenas'],
      fiestas: ['fiestas-de-san-pacho', 'festival-del-currulao'],
    },
  },
  {
    region: 'orinoquia',
    es: {
      intro: [
        'La Orinoquía son los Llanos Orientales: sabanas inmensas que se pierden en el horizonte, ríos que bajan hacia el Orinoco y atardeceres que lo tiñen todo de naranja. Es tierra de ganado, de caballos y de la cultura llanera.',
        'En el sur del Meta, la serranía de La Macarena guarda Caño Cristales, el río de los cinco colores, y al oriente, en el Vichada, el Parque Nacional El Tuparro abre la puerta a la selva y al Orinoco.',
      ],
      whenToGo: [
        'El verano llanero, la temporada seca, va de diciembre a marzo: los caminos están firmes y las sabanas se ven doradas. De abril a noviembre llueve, los ríos crecen y muchas zonas se inundan, lo que trae aves y verde por todas partes.',
        'Caño Cristales luce sus colores en la temporada de lluvias, más o menos de junio a noviembre, cuando el caudal permite que florezca la planta acuática que lo tiñe de rojo.',
      ],
      gettingThere: [
        'Villavicencio, la puerta de los Llanos, está a pocas horas por carretera desde Bogotá. Yopal, Villavicencio y Puerto Carreño tienen aeropuerto.',
        'A La Macarena, el pueblo base para visitar Caño Cristales, se llega en avioneta, sobre todo desde Villavicencio. El Tuparro se visita desde Puerto Carreño, por río o por carretera.',
      ],
      tips: [
        'En temporada de lluvias algunas vías y sabanas se inundan: consulta el estado de las carreteras antes de salir.',
        'En Caño Cristales la visita es con guía y no se permite usar bloqueador ni repelente al bañarse en el río.',
        'Protégete del sol con sombrero y ropa liviana de manga larga: en la sabana hay poca sombra.',
        'Prueba la mamona y busca un parrando llanero para oír el joropo con arpa, cuatro y maracas.',
      ],
    },
    en: {
      intro: [
        'The Orinoquía is the Eastern Plains: vast savannas that stretch to the horizon, rivers flowing toward the Orinoco and sunsets that paint everything orange. It is a land of cattle, horses and llanero culture.',
        'In southern Meta, the La Macarena range holds Caño Cristales, the river of five colors, and further east, in Vichada, El Tuparro National Park opens the door to the jungle and the Orinoco.',
      ],
      whenToGo: [
        'The llanero summer, the dry season, runs from December to March: roads are firm and the savannas turn golden. From April to November it rains, rivers rise and many areas flood, bringing birds and green everywhere.',
        'Caño Cristales shows its colors during the rainy season, roughly from June to November, when the water flow lets the aquatic plant that turns it red bloom.',
      ],
      gettingThere: [
        'Villavicencio, the gateway to the Plains, is a few hours by road from Bogotá. Yopal, Villavicencio and Puerto Carreño have airports.',
        'La Macarena, the base town for visiting Caño Cristales, is reached by small plane, mainly from Villavicencio. El Tuparro is visited from Puerto Carreño, by river or by road.',
      ],
      tips: [
        'In the rainy season some roads and savannas flood: check road conditions before you set out.',
        'Caño Cristales is visited with a guide, and sunscreen and repellent are not allowed when bathing in the river.',
        'Protect yourself from the sun with a hat and light long-sleeved clothes: there is little shade on the savanna.',
        'Try mamona and look for a parrando llanero to hear joropo played on harp, cuatro and maracas.',
      ],
    },
    highlights: {
      sitios: ['cano-cristales', 'parque-el-tuparro', 'villavicencio'],
      platos: ['mamona'],
      experiencias: ['colores-de-cano-cristales', 'vida-de-llano'],
      fiestas: [
        'encuentro-mundial-de-coleo',
        'festival-de-la-bandola-llanera',
        'festival-el-garcero-del-llano',
      ],
    },
  },
  {
    region: 'amazonia',
    es: {
      intro: [
        'La Amazonía colombiana ocupa cerca del 40 % del país y es selva tropical en estado puro: ríos inmensos, lagos donde nadan delfines rosados y comunidades indígenas que conservan sus lenguas y sus saberes.',
        'Leticia, en la triple frontera con Brasil y Perú, es la base para explorar el río Amazonas, Puerto Nariño y los lagos de Tarapoto. Al occidente, en el Putumayo, la selva se encuentra con los Andes en cascadas como el Fin del Mundo.',
      ],
      whenToGo: [
        'Llueve buena parte del año y siempre hace calor. Lo que cambia es el río: entre diciembre y mayo crece (aguas altas) y se navega entre los árboles de la selva inundada; de julio a noviembre baja (aguas bajas), aparecen playas y se camina más.',
        'Cualquier época sirve para ver delfines y aves. En febrero o marzo, el Carnaval del Perdón llena de color a Sibundoy, en el Putumayo, y en julio Leticia celebra el Festival de la Confraternidad Amazónica.',
      ],
      gettingThere: [
        'A Leticia solo se llega en avión, con vuelos directos desde Bogotá. Desde allí, lanchas rápidas por el Amazonas conectan con Puerto Nariño y con las comunidades ribereñas.',
        'El Putumayo, en cambio, tiene carreteras: a Mocoa se llega por tierra desde Pasto o desde Pitalito, en el Huila, y también hay vuelos a Puerto Asís y a Villagarzón.',
      ],
      tips: [
        'Consulta con tiempo las vacunas recomendadas para la selva, como la de la fiebre amarilla.',
        'Usa manga larga y repelente, sobre todo al amanecer y al atardecer, cuando hay más mosquitos.',
        'Recorre la selva y los ríos con guías de las comunidades: conocen el territorio y sus normas.',
        'Lleva efectivo: fuera de Leticia casi no hay cajeros, y en Puerto Nariño no circulan carros.',
      ],
    },
    en: {
      intro: [
        'The Colombian Amazon covers about 40 percent of the country and is tropical rainforest in its purest form: immense rivers, lakes where pink dolphins swim and Indigenous communities that keep their languages and knowledge.',
        'Leticia, at the triple border with Brazil and Peru, is the base for exploring the Amazon River, Puerto Nariño and the Tarapoto lakes. To the west, in Putumayo, the jungle meets the Andes at waterfalls such as the Fin del Mundo.',
      ],
      whenToGo: [
        'It rains much of the year and it is always hot. What changes is the river: from December to May it rises (high water) and you can boat among the trees of the flooded forest; from July to November it drops (low water), beaches appear and you walk more.',
        'Any time is good for dolphins and birds. In February or March the Carnival of Forgiveness fills Sibundoy, in Putumayo, with color, and in July Leticia celebrates the Amazon Brotherhood Festival.',
      ],
      gettingThere: [
        'Leticia can only be reached by plane, with direct flights from Bogotá. From there, fast boats on the Amazon connect with Puerto Nariño and riverside communities.',
        'Putumayo, on the other hand, has roads: Mocoa is reached overland from Pasto or from Pitalito, in Huila, and there are also flights to Puerto Asís and Villagarzón.',
      ],
      tips: [
        'Check well in advance which vaccines are recommended for the jungle, such as yellow fever.',
        'Wear long sleeves and repellent, especially at dawn and dusk, when mosquitoes are most active.',
        'Explore the jungle and rivers with community guides: they know the territory and its rules.',
        'Carry cash: outside Leticia there are hardly any ATMs, and there are no cars in Puerto Nariño.',
      ],
    },
    highlights: {
      sitios: ['leticia', 'puerto-narino', 'lagos-de-tarapoto', 'fin-del-mundo'],
      platos: ['casabe'],
      experiencias: ['delfines-rosados'],
      fiestas: ['festival-de-la-confraternidad-amazonica', 'carnaval-del-perdon'],
    },
  },
  {
    region: 'insular',
    es: {
      intro: [
        'La región insular reúne islas en los dos mares. En el Caribe, San Andrés, Providencia y Santa Catalina forman la Reserva de Biosfera Seaflower, con un mar de siete colores y uno de los sistemas de arrecifes más grandes del Caribe.',
        'Allí vive el pueblo raizal, con su lengua creole, su música y su cocina. En el Pacífico, la isla Gorgona es un parque nacional de selva y arrecifes adonde llegan ballenas y tortugas.',
      ],
      whenToGo: [
        'La temporada seca va de enero a abril, con mar en calma y buena visibilidad para bucear. De junio a noviembre es temporada de huracanes en el Caribe y llueve más, sobre todo en octubre y noviembre.',
        'Diciembre, enero, Semana Santa y mitad de año son temporada alta en San Andrés. Gorgona se visita todo el año; las ballenas jorobadas pasan entre julio y octubre.',
      ],
      gettingThere: [
        'San Andrés tiene aeropuerto con vuelos directos desde Bogotá, Medellín, Cali, Cartagena y otras ciudades. A Providencia se llega desde San Andrés en avioneta o en catamarán.',
        'A Gorgona se llega en lancha desde Guapi, en el Cauca, o desde Buenaventura, con los operadores autorizados por Parques Nacionales.',
      ],
      tips: [
        'Compra la tarjeta de turismo antes de volar a San Andrés: es obligatoria para los visitantes.',
        'Protege el arrecife: usa protector solar biodegradable y no toques ni pises los corales.',
        'En Providencia la vida es tranquila y hay pocos cajeros: lleva efectivo.',
        'En Gorgona las visitas son guiadas y con cupos limitados: reserva con anticipación.',
      ],
    },
    en: {
      intro: [
        'The island region brings together islands in both seas. In the Caribbean, San Andrés, Providencia and Santa Catalina form the Seaflower Biosphere Reserve, with a sea of seven colors and one of the largest reef systems in the Caribbean.',
        'It is home to the Raizal people, with their Creole language, music and food. In the Pacific, Gorgona Island is a national park of rainforest and reefs visited by whales and turtles.',
      ],
      whenToGo: [
        'The dry season runs from January to April, with calm seas and good visibility for diving. From June to November it is hurricane season in the Caribbean and it rains more, especially in October and November.',
        'December, January, Holy Week and mid-year are high season in San Andrés. Gorgona can be visited all year; humpback whales pass between July and October.',
      ],
      gettingThere: [
        'San Andrés has an airport with direct flights from Bogotá, Medellín, Cali, Cartagena and other cities. Providencia is reached from San Andrés by small plane or catamaran.',
        'Gorgona is reached by boat from Guapi, in Cauca, or from Buenaventura, with operators authorized by the National Parks service.',
      ],
      tips: [
        'Buy the tourist card before flying to San Andrés: it is mandatory for visitors.',
        'Protect the reef: use biodegradable sunscreen and do not touch or step on the corals.',
        'Life in Providencia is slow-paced and there are few ATMs: carry cash.',
        'Visits to Gorgona are guided and capacity is limited: book in advance.',
      ],
    },
    highlights: {
      sitios: ['isla-de-san-andres', 'isla-de-providencia', 'isla-gorgona'],
      platos: ['rondon'],
      experiencias: ['buceo-en-seaflower'],
      fiestas: [],
    },
  },
];
