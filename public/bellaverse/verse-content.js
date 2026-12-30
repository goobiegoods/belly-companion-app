// All V7 copy. `reviewed:false` means no clinician has checked it yet. Flip it only when one has.
export const nights=[
 {id:'hungry',reviewed:false,look:'hungry',clue:'Pip’s hand goes to his mouth. He smacks his lips and turns toward you.',yes:'That’s it. Early hunger looks like this, often before any crying.'},
 {id:'change',reviewed:false,look:'fuss',clue:'Pip ate not long ago. Now he’s kicking, and there’s a certain smell.',yes:'Oh yes. That’s a diaper.'},
 {id:'cuddle',reviewed:false,look:'fuss',clue:'Pip’s fed and dry. He’s still grumbling, and he calms a bit when you lean in.',yes:'He just wants to be close.'}
];
export const guesses=[['hungry','He’s hungry'],['change','Diaper time'],['cuddle','Needs a cuddle']];
export const notYet={hungry:'You offer. Pip turns away. Not that one, and checking was a good idea.',change:'All dry in there. Good to check. What else?',cuddle:'He settles for a second, then starts up again. Something else, then.'};
export const goodbyes=['You’re doing better than it feels at 3am.','Drink some water, mama.','Mine finally slept. Yours will too.','Nobody has this figured out.','I left the light on for you.'];
export const neighbors=[['Up since 2:40','Newborn, second week'],['Can’t sleep','36 weeks, hips say no'],['Feeding','Twins, taking turns'],['Just woke up','Week 9, crackers by the bed'],['Rocking','4 months, new tooth maybe'],['Up since 1:15','First night home'],['Pumping','Back to work tomorrow'],['Can’t sleep','39 weeks, bag by the door']];
export const label=[
 ['Aqua','Water. It’s the base of most lotions.'],
 ['Glycerin','Helps skin hold on to water.'],
 ['Shea butter','A rich plant fat that softens skin.'],
 ['Oat extract','Often used in products for dry skin.'],
 ['Phenoxyethanol','A preservative. It keeps germs from growing in products made with water. Worth knowing it’s there.',1],
 ['Parfum (fragrance)','Labels don’t have to say which scents are inside, and fragrance can irritate sensitive skin. Fragrance-free is the simpler pick for a new baby.',1],
 ['Tocopherol','A form of vitamin E.']
];
