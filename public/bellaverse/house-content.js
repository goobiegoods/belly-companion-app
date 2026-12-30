export const discoveries={
 caddy:{title:'The ready drawer',tag:'Nursery',kind:'caddy',text:'Bunny’s getting ready for a change. Put the things you need within reach before lifting a baby onto a changing table.',take:'Refill the diaper caddy before bed.'},
 mat:{title:'Bunny’s little mess',tag:'Nursery',kind:'clean',text:'First get Bunny safely out of the way. Then wipe its paw prints off the practice mat.',take:'After a change, put baby somewhere safe and supervised before cleaning up.'},
 bunny:{title:'Tiny clues',tag:'Nursery',kind:'quiz',text:'Bunny is doing some suspiciously baby-like things today. See what you notice.',take:'Look for hunger and fullness cues.'},
 crib:{title:'The quiet crib',tag:'Nursery',kind:'fact',text:'For infant sleep, keep the sleep space clear and use a firm, flat mattress with a fitted sheet. Place baby on their back for sleep. Bunny stays outside the crib.',take:'Look at the sleep space with fresh eyes.'},
 linen:{title:'The soft basket',tag:'Nursery',kind:'fact',text:'Keep a few clean cloths and diapers in reach of the adult, not within baby’s reach. Fragrance-free wipes or plain water are useful options.',take:'Put a fresh cloth and wipes in the caddy.'},
 lens:{title:'What’s in the bottle?',tag:'Nursery',kind:'fact',text:'Point Belly Lens at a label.'},
 lunch:{title:'Tomorrow’s lunchbox',tag:'Kitchen',kind:'lunch',text:'Future-you just sent a tiny thank-you note. Build the lunch you want to have ready tomorrow.',take:'Keep an easy lunch idea for tomorrow.'},
 fridge:{title:'Fridge note',tag:'Kitchen',kind:'pick',text:'What would you like to have waiting for you tomorrow?',choices:['An easy lunch','A snack I enjoy','A water bottle'],take:'Make one thing easy to grab tomorrow.'},
 sink:{title:'The warm sink',tag:'Kitchen',kind:'fact',text:'Make handwashing supplies easy to reach. After a diaper change, wash your hands and baby’s hands with soap and water.',take:'Restock soap at the sink.'},
 mug:{title:'A mug for you',tag:'Kitchen',kind:'pick',text:'The kitchen is not just for everybody else. Choose something kind for yourself.',choices:['A glass of water','A favorite snack','Five quiet minutes'],take:'Put something for yourself on tomorrow’s list.'},
 table:{title:'Someone else’s turn',tag:'Kitchen',kind:'pick',text:'If someone asks how they can help, give them one whole job instead of a list of ten.',choices:['Could you reset the kitchen?','Could you take care of dinner?','Could you handle laundry tonight?'],take:'Ask for one specific task.'},
 cloud:{title:'Cloud therapy',tag:'Living room',kind:'squeeze',text:'The soft pillow has been waiting for someone to squish it. No assignment. Just play.'},
 lamp:{title:'A little light',tag:'Living room',kind:'toggle',text:'A room looks different when you turn on just one tiny lamp.',take:'Make a cozy corner if it helps you unwind.'},
 bookcase:{title:'A pocket of stories',tag:'Living room',kind:'fact',text:'You don’t have to wait until baby understands the words. A little shared reading or talking can be a lovely routine. Choose a story you actually like.',take:'Keep a favorite story within reach.'},
 window:{title:'The window seat',tag:'Living room',kind:'fact',text:'Nothing to do here except look at the evening light. You do not have to earn a pause.'},
 coffee:{title:'One minute for Mom',tag:'Living room',kind:'checkin',text:'Pick how tonight actually feels. No score. Your choices are not saved.'},
 chair:{title:'Take the soft seat',tag:'Quiet room',kind:'fact',text:'Recovery matters too. Where help is available, let someone else handle a task so you can rest or eat.',take:'Ask someone to take a turn.'},
 apothecary:{title:'The locked apothecary',tag:'Quiet room',kind:'fact',text:'Store medicines and supplements in their original containers, locked away from children. Before using a remedy or supplement during pregnancy, nursing, or with a baby, ask a clinician or pharmacist.',take:'Check that medicines and supplements are stored safely.'},
 notebook:{title:'A note to tomorrow',tag:'Quiet room',kind:'pick',text:'Take one thing off your mental list and leave a kind note for tomorrow-you.',choices:['I can ask for help.','One thing at a time.','Rest is part of the plan.'],take:'Write one gentle reminder.'},
 firstaid:{title:'The little preparation kit',tag:'Quiet room',kind:'fact',text:'A family first-aid kit can include a thermometer, bandages and sterile gauze. Keep contact information for your child’s clinician and local poison center handy.',take:'Check contact details and basic supplies.'},
 garden:{title:'The windowsill garden',tag:'Quiet room',kind:'garden',text:'Give the little garden a drink. Your discovered moments leave petals in this house over time. Nothing wilts if you stay away.'}
};
export const clueGame=[
 {visual:'✺',say:'Baby brings their fist to their mouth and smacks their lips.',options:['Could be hungry','Definitely full','Time to pick an outfit'],answer:0,why:'Those can be early hunger signs. Crying often comes later.'},
 {visual:'☾',say:'Baby turns their head away and closes their mouth during a feed.',options:['Keep offering until the bottle is empty','They may be full','They need a new diaper'],answer:1,why:'Turning away and closing the mouth can signal fullness.'},
 {visual:'✿',say:'The wipes are across the room. Baby is already on a high changing table.',options:['The strap is enough','Take baby along to get the wipes','Reach over as far as you can'],answer:1,why:'Never leave baby on a raised changing surface. Take them with you.'}
];
export const feelings=[
 ['My brain has 19 tabs open.','Choose one thing that matters tonight. Leave the rest until tomorrow.'],
 ['I need someone to take a turn.','If you have support available, ask for one entire job: “Could you reset the kitchen tonight?”'],
 ['I haven’t had a minute to myself.','If someone can take over safely, ask for ten minutes just for you.'],
 ['Honestly? I just want something cute.','Go squish Bella. There is nothing you have to accomplish to belong here.']
];
