import {byId} from './venues';
import {tx} from '../ui/text';

export const errands=()=>[
  {title:tx('Son seans','The last screening'),from:byId.get('n119209139')!,to:byId.get('n2764499738')!,
    start:tx('Bir izleyici sinemada bir kitap bıraktı. İçinde birinin ilk randevusundan kalan iki bilet var.','Someone left a library book at the cinema. Inside are two ticket stubs from a first date.'),
    pickup:tx('Fuayede kitabı al','Pick up the book outside the cinema'),drop:tx('Kitabı iade et','Return the library book'),
    end:tx('Kitap sahibine döndü. Biletler yeni ayraçları oldu.','The couple came to collect the book. They’re using the tickets as bookmarks now.')},
  {title:tx('Tarçın kokusu','A hint of cinnamon'),from:byId.get('n2765160436')!,to:byId.get('n674694560')!,
    start:tx('Bir dondurmacı çocukluğunun elmalı turtasını yeniden yapmak istiyor. Bir dilim götürür müsün?','An ice cream maker is trying to recreate the apple pie of her childhood. Bring her a slice to taste.'),
    pickup:tx('Elmalı turta dilimini al','Collect the slice of apple pie'),drop:tx('Turta kutusunu teslim et','Deliver the pie box'),
    end:tx('Tarçın değilmiş. Kabuğa biraz limon rendelerlermiş.','It was lemon zest in the crust. She’d been adding cinnamon for a year.')},
  {title:tx('Sessiz film','The silent film'),from:byId.get('n4758459319')!,to:byId.get('n2765447371')!,
    start:tx('Bir aile eski bir film makarasını buldu. Gösterim için sinemaya götür.','A family found a reel of silent home movies in the attic. The cinema has agreed to screen it.'),
    pickup:tx('Film kutusunu al','Collect the film canister'),drop:tx('Makiniste teslim et','Hand the film to the projectionist'),
    end:tx('Işıklar söndü. İlk karede, küçük bir kız aynı sinemanın önünde el sallıyordu.','The lights went down. In the first frame a little girl waved from outside this very cinema.')}
];
