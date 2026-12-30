// Bella's little show. Each episode is a script: [what, ...details]. `reviewed:false` = not yet checked by a clinician.
export const episodes=[
{id:'reset',reviewed:false,title:'The five-minute reset',blurb:'Set up tonight so 3am is easier',light:'dusk',script:[
 ['cam',760,480,900,620],['say','Tonight-you is about to do 3am-you a huge favor.'],
 ['walk','caddy'],['cam',470,190,330,300],['say','First stop, the changing spot. Fill it before you need it.'],['tick','Diapers and wipes stocked'],
 ['walk','linen'],['cam',610,230,300,300],['say','One clean outfit for baby. One clean shirt for you. Trust me.'],['tick','Spare clothes out'],
 ['walk','fridge'],['cam',960,190,340,330],['say','Something you can eat with one hand, front and center.'],['tick','One-handed snack ready'],
 ['walk','chair'],['cam',960,700,360,320],['say','Water and a phone charger, right by the good chair.'],['tick','Water and charger by the chair'],
 ['walk','lamp'],['cam',310,640,400,360],['lamp'],['say','And one soft light, on before you go to bed.'],['tick','One low light on'],['night'],
 ['say','Five minutes. That’s all. 3am-you says thank you.'],['hop']]},
{id:'goodnight',reviewed:false,title:'The slow goodnight',blurb:'Putting a sleeping baby down',light:'night',script:[
 ['carry'],['cam',760,480,800,560],['say','He’s finally out. Now for the scary part. Putting him down.'],
 ['walk','crib'],['toys'],['cam',258,275,400,370],['say','First, look at the crib. Pillow, blanket, teddy.'],['toss'],['say','All of it, out. The crib is just for him.'],['tick','Flat, empty crib'],
 ['lay'],['say','Lower him slowly, onto his back. Every sleep, every time.'],['tick','On his back'],
 ['breathe'],['say','Rest your hand on his chest for a breath. Or three.'],['tick','A warm hand, a few breaths'],
 ['say','If he wakes up, you didn’t do it wrong. Babies just do that.'],['walk','linen'],['cam',420,270,640,430],['say','Now tiptoe out like a cartoon burglar.'],['hop'],['tick','Tiptoe']]},
{id:'crying',reviewed:false,title:'When he won’t stop crying',blurb:'A calm order to check things in',light:'night',script:[
 ['fuss'],['cam',262,270,440,380],['say','Some crying has a reason. Some just doesn’t. Let’s go look.'],
 ['walk','crib'],['cam',262,270,400,360],['say','Hungry? Watch for hands at his mouth and smacking lips.'],['tick','Hungry?'],
 ['say','Then the diaper. Then, is he too warm, or too cold?'],['tick','Diaper? Too hot or cold?'],
 ['carry'],['walk','cloud'],['cam',330,720,420,360],['say','Nothing? Hold him close. Sway. Hum something, badly is fine.'],['tick','Close, slow, humming'],
 ['say','Still going, and you need a minute? Lay him in his crib and step out.'],['say','Ten minutes. Breathe. He’s safe there. Gentle hands, always.'],['tick','Need a minute? Crib, then breathe'],
 ['say','And trust your gut. If you ever wonder, his doctor would love to hear from you.'],['tick','Trust your gut'],
 ['say','You’re not failing. This is the hard part, and you’re doing it.'],['hop']]},
{id:'you',reviewed:false,title:'You count too',blurb:'Four small things for you',light:'dawn',script:[
 ['cam',760,480,900,620],['say','This one isn’t about the baby.'],
 ['walk','mug'],['cam',1190,320,380,330],['say','Drink the water. The whole glass. I’ll wait.'],['tick','A full glass of water'],
 ['walk','table'],['cam',1140,350,420,350],['say','When someone says “let me know if I can help,” hand them one whole job.'],['say','“Can you do dinner Thursday?” Done. That’s asking.'],['tick','One real job for someone else'],
 ['walk','window'],['cam',240,680,460,400],['say','Stand by a window for a minute. Morning counts, even if you never slept.'],['tick','A minute of daylight'],
 ['walk','coffee'],['cam',450,800,420,340],['say','And you never have to carry the heavy days by yourself.'],['say','Real people at the Maternal Mental Health Hotline are up all night, just for moms. Call or text 1-833-852-6262.'],['tick','Moms’ hotline, day or night: 1-833-852-6262'],
 ['say','You’re somebody’s whole world. You’re also somebody.'],['hop']]},
{id:'cues',reviewed:false,title:'What’s he telling you?',blurb:'Five little signals, before the crying',light:'dusk',script:[
 ['pip','hungry'],['cam',300,290,520,420],['say','He can’t talk yet. But he’s telling you plenty.'],
 ['walk','crib'],['cam',262,270,380,340],['say','Hands to his mouth, turning toward you? “I’m hungry.”'],['tick','Hands to mouth: hungry'],
 ['pip','full'],['say','Turns away and closes his mouth? “I’m full, thanks.”'],['tick','Turning away: full'],
 ['pip','sleep'],['say','Slow blinks, staring off, a big yawn? “Bedtime, please.”'],['tick','Slow blinks: sleepy'],
 ['pip','fuss'],['say','Squirming, looking anywhere but at you? “A little quiet, please.”'],['tick','Squirming: needs quiet'],
 ['pip','happy'],['say','Bright eyes, right on yours? “Hi. Play with me.”'],['tick','Bright eyes: play time'],
 ['say','You’ll miss a few. He’ll tell you again. That’s how you two learn each other.'],['hop']]},
{id:'bag',reviewed:false,title:'Pack the bag with me',blurb:'The hospital bag, minus the overpacking',light:'dawn',script:[
 ['cam',760,480,900,620],['say','You need less than the internet says. Come on.'],
 ['walk','linen'],['cam',610,230,320,300],['say','For you: a soft robe, cozy socks, and the biggest comfy underwear you own.'],['tick','Robe, socks, comfy underwear'],
 ['walk','caddy'],['cam',470,190,330,300],['say','For baby: two little outfits, one size up from what you think.'],['tick','Two outfits, two sizes'],
 ['walk','table'],['cam',1140,350,420,350],['say','Your ID, your insurance card, and your birth plan, all in one folder.'],['tick','One folder for the papers'],
 ['walk','fridge'],['cam',960,190,340,330],['say','Snacks. Real ones. For your person too, or they’ll eat yours.'],['tick','Snacks for two'],
 ['walk','cloud'],['cam',330,720,420,360],['say','Your own pillow, in a bright case so nobody walks off with it.'],['tick','Your pillow, bright case'],
 ['say','Extra long charger. Car seat already in the car. Done.'],['tick','Long charger, car seat in the car'],
 ['say','Zip it up, put it by the door, and forget about it.'],['hop']]}
];
