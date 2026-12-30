// Cook with Bella. Steps: say = subtitle, then what happens on the counter. Food safety: eggs cooked through, honey for grown-ups only.
export const recipes=[
{id:'oats',name:'Golden milk oats',time:'10 min',serves:'One big bowl',vessel:'pot',end:'bowl',color:'#f3e6cf',need:['½ cup rolled oats','1 cup milk, any kind','½ tsp turmeric','½ tsp cinnamon','1 tbsp honey','A handful of berries'],note:'Honey’s for mamas. Babies get theirs after their first birthday.',steps:[
 {say:'Oats in the pot. Half a cup, or just eyeball it.',add:'oats',n:26},
 {say:'Pour in a cup of milk.',pour:'#fbf3e2'},
 {say:'Now the gold. Turmeric and cinnamon.',add:'spice',n:22},
 {say:'Medium heat. Stir until it’s thick and sunny, about five minutes.',heat:1,stir:'#f2b63f'},
 {say:'Into your favorite bowl it goes.',to:'bowl'},
 {say:'Honey on top. Take your time with this part.',drizzle:'#e8952a'},
 {say:'Berries. As many as you want. It’s your bowl.',add:'berry',n:9,top:1}]},
{id:'bites',name:'One-hand snack bites',time:'10 min, plus chilling',serves:'Makes about 12',vessel:'bowl',end:'plate',color:'#f0dfc4',need:['1 cup rolled oats','½ cup peanut or almond butter','⅓ cup honey','½ cup chocolate chips','2 tbsp ground flaxseed'],note:'Keep them in the fridge for a week. Honey’s for mamas, not little ones under one.',steps:[
 {say:'One bowl. No oven. Oats go in first.',add:'oats',n:30},
 {say:'Half a cup of nut butter. Yes, lick the spoon.',pour:'#c98a4b'},
 {say:'Honey, to hold it all together.',drizzle:'#e8952a'},
 {say:'Chocolate chips. Nobody’s measuring.',add:'choc',n:16},
 {say:'A little flaxseed, and you’re basically a chef.',add:'flax',n:18},
 {say:'Mix until it’s sticky and holds its shape.',stir:'#b87d49'},
 {say:'Now roll. One bite, one little ball.',roll:12},
 {say:'Half an hour in the fridge. Then eat them with one hand, all week.'}]},
{id:'soup',name:'Cozy coconut lentil soup',time:'30 min',serves:'4 bowls, or 1 now and 3 in the freezer',vessel:'pot',end:'bowl',color:'#4a3440',need:['1 tbsp olive oil','1 onion, chopped','2 cloves garlic','1 tbsp mild curry powder','1 cup red lentils, rinsed','1 can coconut milk','3 cups broth','Juice of ½ lemon','A few cilantro leaves'],note:'It freezes beautifully. Future you will cry happy tears.',steps:[
 {say:'A little oil in a warm pot.',drizzle:'#e9c04f',heat:1},
 {say:'Onion and garlic. Let them go soft and sweet, about five minutes.',add:'onion',n:22,stir:null},
 {say:'Curry powder. Breathe that in.',add:'spice',n:24},
 {say:'Red lentils, straight in. No soaking.',add:'lentil',n:40},
 {say:'Coconut milk and broth.',pour:'#f3dcb0'},
 {say:'Let it bubble gently for twenty minutes. Give it a stir now and then.',stir:'#e9a040'},
 {say:'Ladle yourself a big bowl.',to:'bowl'},
 {say:'Squeeze of lemon, a few green leaves. Look at you.',add:'leaf',n:9,top:1}]},
{id:'wrap',name:'The 5-minute egg wrap',time:'5 min',serves:'One hungry mama',vessel:'pan',end:'wrap',color:'#3a3140',need:['1 tsp butter','2 eggs','A splash of milk','A handful of spinach','¼ cup shredded cheddar','1 big tortilla'],note:'Cook the eggs until nothing’s runny. That’s the pregnancy-friendly way.',steps:[
 {say:'A little butter, medium heat.',drizzle:'#ffd76a',heat:1},
 {say:'Spinach first. It looks like a lot. It isn’t.',add:'spinach',n:18},
 {say:'Two eggs and a splash of milk, whisked. In they go.',pour:'#ffd866'},
 {say:'Push them around gently until they’re set all the way through.',stir:'#ffcf4a'},
 {say:'Cheese, while it’s hot.',add:'cheese',n:24,top:1},
 {say:'Tuck it into a tortilla and roll it up tight.',wrap:1},
 {say:'One hand for this. One hand for the baby.'}]},
{id:'jar',name:'Rainbow lunch jars',time:'15 min',serves:'2 jars, for today and tomorrow',vessel:'jar',end:'jar',color:'#fff',need:['1 cup cooked rice, cooled quickly','1 can chickpeas, rinsed','1 cup cucumber, chopped','1 cup cherry tomatoes','½ cup shredded carrot','2 tbsp olive oil','Juice of 1 lemon'],note:'Pop them in the fridge right away, and eat the second one tomorrow.',steps:[
 {say:'Dressing goes at the bottom. Olive oil, lemon, pinch of salt.',layer:'dressing'},
 {say:'Chickpeas next. They like to soak it up.',layer:'chick'},
 {say:'Crunchy cucumber.',layer:'cuke'},
 {say:'Tomatoes. Eat a few. Chef’s rules.',layer:'tomato'},
 {say:'Carrots, like confetti.',layer:'carrot'},
 {say:'Rice on top, and the lid on.',layer:'rice'},
 {say:'When you’re hungry, shake it, tip it out, and lunch is done.',shake:1}]}
];
