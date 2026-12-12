// Extraído de taniasanabria/site/data/catalogo.json (sitio web de Tania Sanabria)
window.NEGOCIO={nombre:"Tania Sanabria",sub:"Makeup Studio Professional",whatsapp:"595976122979",direccion:"Las Residentas 460 esq. 8 de Diciembre, Zona Norte, Fernando de la Mora",mapa:"https://maps.app.goo.gl/jaAUj8b6NrXWj91Z7",
 horario:{1:["09:00","20:00"],2:["09:00","20:00"],3:["09:00","20:00"],4:["09:00","20:00"],5:["09:00","20:00"],6:["09:00","16:00"]},
 politicaSena:"Seña no reembolsable en caso de cancelación o inasistencia. El saldo se abona por transferencia o QR directamente a Tania."};
window.CATEGORIAS=[
 {id:"maquillaje",titulo:"Make-Up & Novias",desc:"Elegancia, visagismo y técnicas de larga duración",color:"#c9a24a"},
 {id:"estetica",titulo:"Estética & Hair",desc:"Diseño de mirada, cejas, trenzas y tocados",color:"#b07a5a"},
 {id:"eventos",titulo:"Eventos VIP",desc:"Glitter Bar, Neon Party y Face Art",color:"#ff4fd8"},
 {id:"academia",titulo:"La Academia",desc:"Formación profesional, talleres y masterclasses",color:"#7a5b16",esCurso:true}];
window.SERVICIOS=[
 {id:"maquillaje-social",cat:"maquillaje",nombre:"Maquillaje Social",precio:200000,sena:100000,dur:60,txt:"A partir de Gs. 200.000"},
 {id:"maquillaje-social-blindado",cat:"maquillaje",nombre:"Maquillaje Profesional Alta Gama Alta Resistencia",precio:350000,sena:100000,dur:60,txt:"Gs. 350.000"},
 {id:"maquillaje-alta-gama",cat:"maquillaje",nombre:"Maquillaje Social Alta Gama",precio:250000,sena:100000,dur:90,txt:"A partir de Gs. 250.000"},
 {id:"maquillaje-alta-gama-blindado",cat:"maquillaje",nombre:"Maquillaje Alta Gama Blindado",precio:380000,sena:100000,dur:90,txt:"Gs. 380.000"},
 {id:"maquillaje-aerografo",cat:"maquillaje",nombre:"Maquillaje HD con Aerógrafo",precio:500000,sena:100000,dur:120,txt:"Gs. 500.000"},
 {id:"maquillaje-novias",cat:"maquillaje",nombre:"Novia Golden",precio:1200000,sena:200000,dur:150,txt:"Gs. 1.200.000",extra:"Tocado artesanal opcional (Gs. 300.000 a 500.000)"},
 {id:"maquillaje-novia-plata",cat:"maquillaje",nombre:"Novia Plata",precio:800000,sena:200000,dur:150,txt:"Gs. 800.000"},
 {id:"maquillaje-quinceaneras",cat:"maquillaje",nombre:"Quinceañeras & Debutantes",precio:600000,sena:100000,dur:150,txt:"Gs. 600.000",extra:"Corona o tocado personalizado opcional"},
 {id:"maquillaje-artistico-fx",cat:"maquillaje",nombre:"Maquillaje Artístico FX & Halloween",precio:350000,sena:100000,dur:120,txt:"A partir de Gs. 350.000"},
 {id:"maquillaje-delineados",cat:"maquillaje",nombre:"Maquillaje de Delineados",precio:120000,sena:50000,dur:50,txt:"Gs. 120.000"},
 {id:"cejas",cat:"estetica",nombre:"Diseño y Perfilado de Cejas",precio:80000,sena:40000,dur:45,txt:"Gs. 80.000"},
 {id:"trenzas",cat:"estetica",nombre:"Trenzas Kanekalon (Diseño Exclusivo)",precio:200000,sena:100000,dur:120,txt:"A partir de Gs. 200.000"},
 {id:"tocados",cat:"estetica",nombre:"Tocados y Accesorios Nupciales",precio:300000,sena:0,dur:30,txt:"Gs. 300.000 a 500.000"},
 {id:"glitter-bar",cat:"eventos",nombre:"Estación Glitter Bar Premium",precio:800000,sena:150000,dur:120,txt:"A partir de Gs. 800.000",evento:true},
 {id:"neon-party",cat:"eventos",nombre:"Experiencia Neon Party",precio:850000,sena:150000,dur:120,txt:"A partir de Gs. 850.000",evento:true},
 {id:"combo-glitter-neon",cat:"eventos",nombre:"Combo: Glitter Bar + Neon Party",precio:1500000,sena:150000,dur:120,txt:"A partir de Gs. 1.500.000",evento:true},
 {id:"caritas-pintadas",cat:"eventos",nombre:"Art Makeup & Caritas Pintadas (Infantil)",precio:250000,sena:100000,dur:60,txt:"Gs. 250.000 / hora",evento:true,porHora:true}];
window.CURSOS=[
 {id:"curso-automaquillaje",nombre:"Automaquillaje Premium",modalidad:"Intensivo: 1 jornada de 5 h o 2 de 2,5 h",tipo:"unico",precio:600000,matricula:0,meses:1,sena:100000,txt:"Gs. 600.000 (Taller + Matrícula)"},
 {id:"curso-maquillador-inicial",nombre:"Maquillador Inicial",modalidad:"7 meses · 1 clase semanal",tipo:"mensual",precio:450000,matricula:100000,meses:7,sena:100000,txt:"Gs. 450.000/mes + Matrícula Gs. 100.000"},
 {id:"curso-maquillador-avanzado",nombre:"Maquillador Avanzado",modalidad:"4 meses · 1 clase semanal intensiva",tipo:"mensual",precio:500000,matricula:100000,meses:4,sena:100000,txt:"Gs. 500.000/mes + Matrícula Gs. 100.000"},
 {id:"curso-artistico-regular",nombre:"Maquillaje Artístico · Regular (3 Meses)",modalidad:"Neón, glitter bar, gemas y presupuestos de eventos",tipo:"mensual",precio:500000,matricula:100000,meses:3,sena:100000,txt:"Gs. 500.000/mes + Matrícula Gs. 100.000"},
 {id:"curso-artistico-masterclass",nombre:"Maquillaje Artístico · Masterclass VIP (1 Día)",modalidad:"Inmersión práctica de 5 horas",tipo:"unico",precio:1000000,matricula:0,meses:1,sena:0,txt:"Gs. 1.000.000 (sin matrícula)"},
 {id:"curso-fotografia-beauty",nombre:"Fotografía Beauty",modalidad:"Clase intensiva teórico-práctica de 3 horas",tipo:"unico",precio:350000,matricula:100000,meses:1,sena:100000,txt:"Gs. 350.000 + Matrícula Gs. 100.000"}];
