/* 나이테 책지도 그림(2026-12-23): 24주제 + 보상 4가지. 휴대폰마다 다른 이모지 대신 직접 그림.
 * 64×64 자리, 모양 하나 = [색, 경로] 또는 [색, 경로, 선 굵기]. NaiteIcon.draw(c,이름,가운데x,가운데y,크기,'wood') = 나무에 새긴 모양 */
(function(){
function e(x,y,a,b){b=b||a;return 'M'+(x-a)+' '+y+'a'+a+' '+b+' 0 1 0 '+2*a+' 0a'+a+' '+b+' 0 1 0 '+-2*a+' 0Z';}
function r(x,y,w,h,q){q=q||0;return 'M'+(x+q)+' '+y+'h'+(w-2*q)+'a'+q+' '+q+' 0 0 1 '+q+' '+q+'v'+(h-2*q)+'a'+q+' '+q+' 0 0 1 '+-q+' '+q+'h'+-(w-2*q)+'a'+q+' '+q+' 0 0 1 '+-q+' '+-q+'v'+-(h-2*q)+'a'+q+' '+q+' 0 0 1 '+q+' '+-q+'Z';}
var K='#3B2A22',W='#FFFDF6',eyes=function(x1,x2,y,s){return [K,e(x1,y,s)+e(x2,y,s)];},cheek=function(x1,x2,y,s){return ['#F29C8E',e(x1,y,s,s*.7)+e(x2,y,s,s*.7)];};
var I={
animals:[['#A8703F',e(16,18,8)+e(48,18,8)],['#E8B98A',e(16,18,4)+e(48,18,4)],['#B97F4B',e(32,34,23,21)],['#F3D9B4',e(32,42,11,9)],[K,e(32,38,4,3)],eyes(22,42,31,2.6),[K,'M32 41v3M32 44q-4 4-7 1M32 44q4 4 7 1',1.8],cheek(16,48,39,3.6)],
vehicles:[['#D9553F','M8 40q0-9 8-10l6-11q2-4 7-4h10q5 0 8 4l6 10q6 1 6 9v6q0 3-3 3H11q-3 0-3-3Z'],['#CDE8F2','M22 29l4-8q1-2 4-2h1v10ZM35 19h4q3 0 4 2l5 8H35Z'],['#F6C95B',e(55,36,2.6,3)],['#B23F2E',r(8,41,51,4,2)],['#3E3A3A',e(20,46,7.5)+e(47,46,7.5)],['#D9D5CC',e(20,46,3.2)+e(47,46,3.2)]],
christmas:[['#8E5B36',r(28,50,8,9,1)],['#2F7A50','M32 26l19 21q2 5-4 5H17q-6 0-4-5Z'],['#3A8E5E','M32 17l15 17q2 4-3 4H20q-5 0-3-4Z'],['#4BA56F','M32 8l10 13q2 4-2 4H24q-4 0-2-4Z'],['#F6C244','M32 2l2.4 5 5.4.6-4 3.7 1.100 5.400L32 14l-4.900 2.700 1.100-5.400-4-3.700 5.400-.6Z'],['#E5533D',e(26,33,2.6)+e(41,47,2.6)],['#F6C95B',e(37,31,2.3)+e(22,46,2.4)],['#8CC8E8',e(32,43,2.5)]],
food:[['#7A4B2A','M32 20q0-8 5-12',3.2],['#5FA653','M35 14q5-9 15-7q-3 10-15 7Z'],['#DE4B3C','M32 20q-6-5-13-3Q8 21 9 35q2 15 12 21q5 3 11 0q6 3 11 0q10-6 12-21q1-14-10-18q-7-2-13 3Z'],['#F08472',e(19,30,3.600,6)]],
colors:[['#E8604C','M6 46a26 26 0 0 1 52 0h-6a20 20 0 0 0-40 0Z'],['#F2B33D','M12 46a20 20 0 0 1 40 0h-6a14 14 0 0 0-28 0Z'],['#5FB06A','M18 46a14 14 0 0 1 28 0h-5a9 9 0 0 0-18 0Z'],['#4E93CC','M23 46a9 9 0 0 1 18 0h-5a4 4 0 0 0-8 0Z'],[W,e(10,47,7,6)+e(18,48,7,5.5)+e(5,50,4,3)+e(54,47,7,6)+e(46,48,7,5.5)+e(59,50,4,3)],['#DCE7EE',r(4,49,20,4,2)+r(40,49,20,4,2)]],
numbers:[['#4E93CC',r(7,33,23,23,4)],['#E8604C',r(34,33,23,23,4)],['#F2B33D',r(20,8,23,23,4)],[W,'M29 15.500l3.500-2.500v13',3.4],[W,'M14 40.500q4-4 8 0q1 3-3 6l-5 4h9',3.2],[W,'M41 39.500q7-3 8 1q0 3.500-4 3.700q5 .3 4.500 4q-1.500 4-9 1.800',3.2]],
family:[['#5B3A28',e(20,22,11,12)],['#4F7FB5','M6 58q0-20 14-20t14 20Z'],['#F6CFA8',e(20,24,8.500,9)],['#5B3A28','M11 21q2-10 9-9q8 0 9 9q-9 0-13-4q-1 3-5 4Z'],['#8A4F2D','M32 34q-1-22 12-22t12 22Z'],['#E58A6F','M30 58q0-20 14-20t14 20Z'],['#F6CFA8',e(44,24,8.500,9)],['#8A4F2D','M35 22q2-9 9-9q8 0 9 9q-7 0-10-4q-3 4-8 4Z'],['#F2B33D','M22 60q0-13 10-13t10 13Z'],['#6B4229',e(32,41,8,8)],['#F9D8B6',e(32,43,6.800,6.800)],eyes(17,23,25,1.3),eyes(41,47,25,1.3),eyes(29.500,34.500,43,1.2),['#C0604A','M29.500 46q2.500 2.500 5 0M17.500 29q2.500 2 5 0M41.500 29q2.500 2 5 0',1.3]],
bedtime:[['#F4C64F','M41 7A26 26 0 1 0 57 42A22 22 0 0 1 41 7Z'],['#E0A72F','M20 36q3 3 6 0',2],['#F29C8E',e(19,43,3.2,2.2)],['#F7DD8A','M50 10l1.800 4 4.200.5-3.200 2.900.9 4.200-3.700-2.100-3.700 2.100.9-4.200-3.200-2.900 4.200-.5ZM55 27l1.200 2.700 2.900.3-2.200 2 .6 2.900-2.500-1.500-2.500 1.500.6-2.900-2.200-2 2.900-.3Z'],['#B97F1F','M28 47q4 3 7 0',2]],
feelings:[['#F6C544',e(32,33,24)],eyes(23,41,29,3.2),[W,e(24,28,1)+e(42,28,1)],['#A33F33','M20 38q12 4 24 0q-2 12-12 12t-12-12Z'],['#EF8576','M26 47.500q6-5 12 0q-6 4.500-12 0Z'],['#F39A6B',e(14.500,38,4,2.800)+e(49.500,38,4,2.800)]],
body:[['#F2B58E','M12 36q-3-13 7-14q9 0 9 11q0 6-2 11q-1 9-7 9q-6-1-5-9q0-4-2-8Z'],['#F2B58E',e(11,20,3.100,3.700)+e(16.500,16,2.700,3.400)+e(21.800,15.500,2.400,3.100)+e(26.300,17.500,2.100,2.800)],['#E79A73','M36 44q-3-13 7-14q9 0 9 11q0 5-2 9q-1 9-7 9q-6-1-5-9q0-3-2-6Z'],['#E79A73',e(53,28,3.100,3.700)+e(47.500,24,2.700,3.400)+e(42.200,23.500,2.400,3.100)+e(37.700,25.500,2.100,2.800)],['#FAD3B6',e(20,29,4,3)+e(44,37,4,3)]],
bugs:[['#5B9A3E','M19 14q-3-8-8-8M27 13q1-8 6-9',2.400],['#E5533D',e(10.500,6,2.600)+e(33.500,4,2.600)],['#7FBF56',e(54,47,7,7.500)],['#6AAE46',e(45,49,8.500,8.500)],['#8CCB62',e(34,46,9.500,10)],['#6AAE46',e(25,38,10,10.500)],['#E8604C',e(23,24,13,12.500)],eyes(18,28,23,2.700),['#8E2F22','M20 29.500q3 3 6 0',1.800],['#F6C95B',e(34,47,2.600)+e(46,50,2.200)+e(26,42,2.400)]],
dinosaurs:[['#E59A3C','M12 25l-3-6 7 1 0-7 6 5 4-7 4 8 6-4 1 8Z'],['#4FA37A','M5 56q8-1 9-13q1-18 14-20q3 0 5 1q1-13 14-13q13 0 13 11q0 8-9 8h-5q3 8 0 15l1 8q0 3-3 3h-5q-2 0-2-3v-4h-8v4q0 3-3 3h-5q-3 0-3-4q-6 5-13 4Z'],['#CDE7B8','M36 30q6 10 0 18q-6 2-10-1q9-5 10-17Z'],[K,e(48,18,2.600)],[W,e(48.700,17.200,.9)],['#2F6E50','M50 25q5 1 9-2',1.800],['#F29C8E',e(43,24,2.600,1.800)]],
nature:[['#C9764A','M17 42h30l-3.500 16q-.5 2-3 2h-17q-2.500 0-3-2Z'],['#DD8C5C',r(14,37,36,8,3)],['#4C9A52','M32 38q-1-10 0-19',3.400],['#6DB95F','M32 27q-17 1-18-14q16-2 18 14Z'],['#57A64F','M32 22q0-15 17-17q2 17-17 17Z'],['#A9DB8E','M19 17q6 2 10 7M44 10q-6 3-9 8',1.600]],
'weather-seasons':[['#F6BE3E',e(24,24,12)],['#F6BE3E','M24 4v5M7 12l4 3M4 27l5-1M41 11l-4 4',3.400],['#EAF1F5',r(22,38,28,12.5,5)],['#EAF1F5',e(24,40,10)+e(36,33,13)+e(48,41,9.5)],['#5AA3D6','M24 54l-2 5M35 54l-2 5M46 54l-2 5',3.400]],
pets:[['#8A5630','M12 14q-9 3-7 20q2 10 9 8q5-3 5-24ZM52 14q9 3 7 20q-2 10-9 8q-5-3-5-24Z'],['#F1D3A6','M32 10q19 0 19 21q0 24-19 24T13 31Q13 10 32 10Z'],['#B97F4B','M38 12q12 3 12 18q-5 7-12 2q-5-8 0-20Z'],[W,e(32,43,10.500,8.500)],[K,e(32,38,4.300,3.200)],eyes(23,41,29,2.800),['#E8776A','M29 46h6v4q-3 4.500-6 0Z'],[K,'M32 41v3M32 44q-4 4-7 1M32 44q4 4 7 1',1.700]],
farm:[['#5C6B73',r(14,14,4,14,1.500)],['#3E8E5A','M8 28h22v18H8q-3 0-3-3V32q0-4 3-4Z'],['#2F7A4C',r(28,36,22,10,2)],['#3E8E5A','M28 40V14q0-3 3-3h18q3 0 3 3v26Z'],['#CDE8F2',r(33,16,14,13,2)],['#F6C95B',e(8,34,2.300)],['#3E3A3A',e(44,46,13)+e(14,50,8.500)],['#F2B33D',e(44,46,6.500)+e(14,50,4)],['#3E3A3A',e(44,46,2.300)+e(14,50,1.400)]],
ocean:[['#4E9FD0','M5 38q1-17 22-17q17 0 22 13q8 1 9-9q4 24-13 28q-8 4-20 4Q5 57 5 38Z'],['#E9F4F8','M7 45q9 6 20 3q5 6 13 6q-7 3-15 3Q10 57 7 45Z'],['#4E9FD0','M57 28q-9-1-10-9q7-1 10 4q2-6 7-5q0 9-7 10Z'],['#8CC8E8','M25 18q0-7-6-8M25 18q0-8 7-9',2.800],[K,e(16,37,2.500)],[W,e(16.700,36.200,.8)],['#2F7FB0','M12 44q5 3 9 0',1.800],['#3A86B8','M30 43q6 0 9 8q-9 1-9-8Z']],
monsters:[['#F2B33D','M17 17l-5-11 11 6ZM47 17l5-11-11 6Z'],['#8A6BBE','M32 10q22 0 22 26v18q0 4-4 2l-5-4-6 5-7-5-7 5-6-5-5 4q-4 2-4-2V36Q10 10 32 10Z'],[W,e(32,28,10)],[K,e(33,29,5)],[W,e(35,27,1.700)],['#4E3578','M20 41q12 5 24 0q-3 10-12 10t-12-10Z'],[W,'M24 42.300l3 4 2.500-3.300ZM40 42.300l-3 4-2.500-3.300Z'],['#C9B5E6',e(16,38,2.200)+e(48,38,2.200)]],
halloween:[['#5E8F3E','M30 18q0-9 7-12l3 4q-4 2-3 8Z'],['#D9702B',e(17,37,12,18)+e(47,37,12,18)],['#EC8A3A',e(32,37,14,20)],['#F4A259',e(25,35,4,14)],['#4A2A1C','M17 34l5-8 5 8ZM37 34l5-8 5 8ZM15 41q17 7 34 0q-4 12-17 12T15 41Z'],['#F6C95B','M27 43.600h5v4h-5ZM36 51l4-1v-3.500l-4 .8Z']],
'songs-rhymes':[['#8A5BB5','M22 46V15q0-2 2-2.500l24-5q3-.5 3 2V40h-6V19l-17 3.600V46Z'],['#A67BD0',e(20.500,48,9,7.500)+e(43.500,42,9,7.500)],['#F2B33D','M8 14l1.900 4.100 4.500.5-3.300 3 .9 4.400L8 23.800 4 26l.9-4.400-3.300-3 4.500-.5Z'],['#E8776A',e(56,54,3.200)],['#D9C3EE',e(17.500,46,2.800,2)+e(40.500,40,2.800,2)]],
'school-friends':[['#8E5B36',r(31,3,2,14)],['#E5533D','M33 3l12 4-12 4.500Z'],['#F1D9A8',r(5,30,54,27,2)],['#FBE9C4','M18 57V26l14-11 14 11v31Z'],['#CF5F48','M14 28l18-15 18 15-3 3-15-12-15 12Z'],['#CF5F48',r(3,28,14,5,1.500)+r(47,28,14,5,1.500)],['#8CC8E8',r(8,38,7,8,1)+r(49,38,7,8,1)],[W,e(32,31,5.500)],[K,'M32 28v3.300l2.300 1.300',1.500],['#8A5630','M25.500 57V46q0-6 6.500-6t6.500 6v11Z'],['#F2B33D',e(35.500,49,1.200)]],
'daily-routine':[['#9FB4BF','M46 32V13q0-6 6-6q5 0 5 5',3.400],['#D3EAF5',e(16,25,6.500)+e(26,20,8)+e(36,26,6)],[W,e(14,23,1.800)+e(23,17,2.300)+e(35,24,1.600)],['#BFD0D8','M15 52l-3 7M47 52l3 7',4],['#FDFBF4','M6 34h52q0 20-14 20H20Q6 54 6 34Z'],['#E3E9E6','M9 42q6 8 16 9h14q10-1 16-9q-2 12-11 12H20Q11 54 9 42Z'],['#7FB9D6',r(3,30,58,6,3)],['#F6C544',e(42,24,5)+'M34 31q0-5 6-5h6q5-1 6 0q0 6-4 6H36Z'],['#E8803A','M36.500 24l-4 1.800 4.300 1.400Z'],[K,e(40.500,23,1)]],
'opposites-concepts':[['#F6C95B','M32 6a26 26 0 0 0 0 52Z'],['#3F5E8C','M32 6a26 26 0 0 1 0 52Z'],['#EE9A3A',e(32,32,11)],['#F6E7B0','M32 21a11 11 0 0 1 0 22Z'],['#EE9A3A','M18 32h-5M22 22l-4-4M22 42l-4 4M28 17l-1-4M28 47l-1 4',3],[W,e(47,24,1.700)+e(51,35,1.300)+e(45,44,1.700)+e(39,15,1.300)+e(40,50,1.200)]],
imagination:[['#D9A066','M31 9Q5 10 5 33q0 22 25 23q8 0 7-7q-1-7 6-7h7q9 0 9-10Q57 8 31 9Z'],['#FBF1DF',e(29,46,4.500,3.500)],['#E8604C',e(16,28,5)],['#F2B33D',e(26,18,5)],['#5FB06A',e(40,18,5)],['#4E93CC',e(50,29,4.700)],['#8A6BBE',e(16,41,4.500)]],
};
/* 앱 안내에 쓰는 그림(2026-12-23): 이모지 대신. 아래 EM2가 이모지 → 이름 */
var SK='#F7C99B',SD='#E3A673',PP='#FFFDF6',GR='#8FA3AD',star=function(x,y,s){for(var o='',i=0;i<10;i++){var a=-Math.PI/2+i*Math.PI/5,q=i%2?s*.46:s;o+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(1)+' '+(y+q*Math.sin(a)).toFixed(1);}return o+'Z';};
function face(m){return [['#F6C544',e(32,32,25)]].concat(m);}
function medal(c,d,t){return [['#4F7FB5','M18 4h12l6 22-9 5Z'],['#E5533D','M46 4H34l-6 22 9 5Z'],[c,e(32,42,18)],[d,e(32,42,13)]].concat(t?[[PP,t,3.600]]:[['#FFF1B8',star(32,42,9)]]);}
function book(c,d){return [[d,r(12,8,42,48,5)],[PP,r(16,46,36,8,2)],[c,'M12 13q0-5 5-5h33q4 0 4 4v32H18q-6 0-6 6Z'],['#FFF1D0',r(24,18,20,4,2)+r(24,26,13,4,2)]];}
function hand(x){return [[SK,'M23 34V17M31 30V11M39 31V13M47 35V19',7.600],[SK,'M20 47L10 37',8],[SK,r(19,27,32,30,13)],[SD,'M27 45q9 1 14-6',2]].concat(x||[]);}
var J={
books:[['#D9553F',r(8,43,46,13,4)],[PP,r(16,46,38,7,2)],['#3E8E5A',r(13,30,43,13,4)],[PP,r(13,33,36,7,2)],['#4E93CC',r(9,17,42,13,4)],[PP,r(17,20,34,7,2)],['#F2B33D','M40 17h7v14l-3.500-3-3.500 3Z']],
book:[['#B5713C','M4 15q14-5 28 2q14-7 28-2v39q-14-4-28 2q-14-6-28-2Z'],[PP,'M8 13q13-4 24 4v35q-11-6-24-3ZM56 13q-13-4-24 4v35q11-6 24-3Z'],['#D9CDB4','M32 17v35M13 23q7-1 13 2M13 31q7-1 13 2M13 39q7-1 13 2M51 23q-7-1-13 2M51 31q-7-1-13 2M51 39q-7-1-13 2',2]],
bookg:book('#4FA36B','#35784B'),bookb:book('#4E93CC','#356E9E'),
medal:medal('#E9B03A','#F6CB5E'),gold:medal('#E3A42C','#F2BF4C','M28.500 38.500l4-3v13.500'),silver:medal('#A9B6BD','#C2CDD3','M27.500 38q4.500-4 8.500 0q1 3-3 6l-5 4.500h9'),bronze:medal('#B97843','#CF9260','M28 36.500q7-3 8 1.500q0 3-4 3.500q5 .3 4.500 4q-1.500 4-9 2'),
talk:[['#57A64F','M22 25h28q9 0 9 9v7q0 9-9 9h-1l2 9-11-9H22Z'],['#5AA3D6','M14 7h28q10 0 10 10v10q0 10-10 10H27L14 48l1-11q-10 0-10-10V17Q5 7 14 7Z'],[PP,e(18,22,3)+e(28.500,22,3)+e(39,22,3)]],
cart:[['#6E7F88','M5 11h7q3 0 4 3l6 28q1 4 5 4h23',4.200],['#F2B33D','M17 18h38q3 0 2 4l-4 14q-1 3-4 3H22Z'],['#D8932A','M27 19l2 19M36 19v19M46 19l-2 19',2.400],['#4A5860',e(27,54,5)+e(47,54,5)],['#DCE4E8',e(27,54,2)+e(47,54,2)]],
bell:[['#D8932A',e(32,53,6.500)],['#F2B33D','M32 7q17 0 17 20q0 13 7 19q2 4-3 4H11q-5 0-3-4q7-6 7-19Q15 7 32 7Z'],['#F2B33D',e(32,7,4)],['#FBE0A0','M22 25q1-9 7-11',3]],
grad:[['#2F5E50','M16 32v14q16 11 32 0V32Z'],['#3E7D6A','M32 11l30 14-30 14L2 25Z'],['#F2B33D','M32 25l21 6v14',2.600],['#F2B33D',e(53,48,4,6)]],
repeat:[['#4E93CC','M11 31q0-14 14-14h20',7],['#4E93CC','M42 6l14 11-14 11Z'],['#3E8E5A','M53 33q0 14-14 14H19',7],['#3E8E5A','M22 36L8 47l14 11Z']],
box:[['#C98F52','M7 21l25 10v28L7 48Z'],['#B27A40','M57 21L32 31v28l25-11Z'],['#E2B27A','M32 9l25 12-25 10L7 21Z'],['#F6E2BD','M20 15l25 11v9l-7 3V29L13 18Z']],
memo:[[PP,r(10,6,38,52,4)],['#D9CDB4',r(10,6,38,52,4),1.600],['#5AA3D6','M18 19h22M18 28h22M18 37h13',3],['#F2B33D','M53 20l6 5-19 24-8 4 2-9Z'],['#E8776A','M53 20l3-3q2-2 5 0t1 5l-3 3Z'],['#5B4636','M34 49l-2 4 4.500-2Z']],
laugh:face([[K,'M15 27l8-4M15 21l8 3M49 27l-8-4M49 21l-8 3',2.800],['#A33F33','M17 35h30q-1 16-15 16T17 35Z'],[PP,'M19 35h26l-1 4H20Z'],['#EF8576',e(32,47,7,3.500)]]),
sleep:face([[K,'M16 30q5 4 10 0M36 30q5 4 10 0',2.600],['#C0604A',e(33,43,4,4.500)],['#F39A6B',e(14,38,3.500,2.500)+e(49,38,3.500,2.500)],['#4E93CC','M43 5h8l-8 9h8M55 14h6l-6 7h6',2.800]]),
heart:[['#F2B33D','M32 57Q5 39 6 22Q8 8 20 8q8 0 12 8q4-8 12-8q12 0 14 14q1 17-26 35Z'],['#FBE0A0','M14 24q0-8 7-9',3.400]],
phone:[['#3F4C54',r(13,4,30,56,7)],['#DDF0F2',r(17,11,22,40,2)],['#8FA3AD',e(28,55.500,2)],['#3E8E5A',e(45,33,14)],[PP,'M45 26v13M39.500 34l5.500 5.500 5.500-5.500',3.400]],
share:[['#D9A066','M8 34h48v18q0 5-5 5H13q-5 0-5-5Z'],['#F3D39B','M8 34h12l4 7h16l4-7h12v4H8Z'],['#3E8E5A','M32 34V14',6],['#3E8E5A','M19 18L32 4l13 14Z']],
pencil:[['#F2B33D','M42 9l13 13-30 30-13-13Z'],['#D8932A','M48.500 15.500l6.500 6.500-30 30-6.500-6.500Z'],['#F6DDB8','M12 39l13 13L7 57Z'],['#4A3A30','M9 50l5 5-7 2Z'],['#B9C6CC','M38 13l4-4 13 13-4 4Z'],['#E8776A','M42 9l4-4q3-2 6 1l6 6q3 3 1 6l-4 4Z']],
party:[['#F2B33D','M20 23l22 22-32 14q-6 1-5-5Z'],['#E5533D','M15 35l14 16-9 4-9-10ZM20 23l22 22-5 2-19-19Z'],['#8A6BBE',e(33,32,4,13).replace(/$/,'')],['#5AA3D6','M35 24q-3-9 4-16M42 32q8-8 17-4',3.400],['#E8604C',e(50,12,3.400)+e(27,10,2.800)],['#3E8E5A',e(57,40,3.200)+e(45,21,2.800)],['#F2B33D',e(55,20,2.800)+e(47,45,2.600)]],
camera:[['#4A5860','M22 14l4-6h13l4 6Z'],['#5C6E78',r(5,14,54,40,7)],['#D9553F',r(5,24,54,6)],['#DCE4E8',e(32,35,14)],['#3F4C54',e(32,35,10.500)],['#5AA3D6',e(32,35,7)],['#D5ECF8',e(29,32,2.300)],['#F6C95B',r(46,18,8,4,1.500)]],
thumb:[['#4E93CC',r(6,29,13,28,3.500)],[SK,'M21 32q9-6 10-20q1-7 7-6q7 1 5 13l-2 8h13q6 1 5 7q0 3-2 4q3 5-1 8q1 5-3 7q0 4-6 4H31q-5 0-10-4Z'],[SD,'M45 38h11M44 46h11M43 53h7',1.800]],
speak:[['#5B8FB9','M7 57q0-9 7-11q-8-6-8-18Q7 9 25 9q15 0 17 14l5 9q0 2-4 3v6q0 5-8 4v12Z'],[PP,'M36 38l8-1',2.400],['#F2B33D','M50 26l8-5M52 34h9M50 42l8 5',3.400]],
write:[[PP,r(6,38,46,20,4)],['#D9CDB4','M13 46h20M13 52h12',2.400],[SK,'M62 24q-2 20-19 24q-9 1-10-4q-6-1-4-6l12-14q8-8 21 0Z'],['#4E93CC','M44 6l7 4-19 34-6 5 0-9Z'],['#3F4C54','M26.500 44l-.5 5 4-3.200Z'],[SD,'M39 33q6 0 8-5',2]],
globe:[['#5AA3D6',e(32,32,25)],['#5FAF55','M14 16q9-9 20-7q3 5-3 7q-1 6-7 6q0 7-6 6q-7-4-4-12ZM36 27q9-5 17 1q5 8 0 15q-6 7-10 7q-5-3-3-9q-7-6-4-14ZM13 38q7-1 9 5q0 6-3 8q-7-5-6-13Z'],['#A9D6F0','M13 27q2-7 7-11',2.600]],
moonstar:[['#F4C64F','M39 8A24 24 0 1 0 56 43A21 21 0 0 1 39 8Z'],['#F7DD8A',star(51,17,8)]],
note:[['#8A5BB5','M24 47V13q0-3 3-3.500l22-4.500q3 0 3 3v31h-6V20l-16 3.500V47Z'],['#A67BD0',e(21,48,9.500,8)+e(43,41,9.500,8)]],
baby:[['#F9D5B2',e(32,34,24)],['#F9D5B2',e(8,36,4.500)+e(56,36,4.500)],['#A8703F','M32 10q-4-7 3-8q6 1 3 6',3],eyes(22,42,33,2.700),cheek(15,49,41,4),['#C0604A','M25 43q7 7 14 0',2.600]],
child:[['#6B4229',e(32,28,24,23)],['#F9D5B2',e(32,36,20,20)],['#6B4229','M12 32q2-19 20-19t20 19q-9-2-13-9q-9 9-27 9Z'],eyes(24,40,38,2.500),cheek(18,46,44,3.200),['#C0604A','M26 46q6 5 12 0',2.400]],
person:[['#4F7FB5','M9 61q0-19 23-19t23 19Z'],['#5B3A28',e(32,23,18,18)],['#F6CFA8',e(32,27,14.500,16)],['#5B3A28','M16 24q0-18 16-18t16 18q-8-1-12-7q-7 7-20 7Z'],eyes(26,38,28,2),['#C0604A','M27 35q5 4 10 0',2.200]],
lock:[['#8FA3AD','M20 30V20q0-12 12-12t12 12v10',5.600],['#F2B33D',r(11,28,42,30,7)],['#8A5A1E',e(32,40,4.200)+'M30 41h4l1.500 9h-7Z']],
clip:[['#B27A40',r(9,9,46,50,6)],[PP,r(15,16,34,38,2)],['#8FA3AD',r(21,5,22,11,4)],['#5AA3D6','M22 27h20M22 35h20M22 43h12',3]],
horn:[['#E5533D','M10 25h12v17H10q-5 0-5-5v-7q0-5 5-5Z'],['#F08472','M22 25L47 9v49L22 42Z'],['#D9D5CC',e(47,33.500,5,24.500)],['#8FA3AD','M13 42h9l3 14h-8Z'],['#F2B33D','M56 23l5-4M58 33h5M56 43l5 4',3.200]],
gift:[['#E5533D',r(9,28,46,30,4)],['#F08472',r(5,18,54,13,3.500)],['#F6C95B',r(28,18,8,40)],['#F6C95B','M32 18q-18 0-15-9q4-7 15 9q11-16 15-9q3 9-15 9Z',4.200]],
flag:[['#8E5B36',r(9,4,4.500,56,2)],[PP,'M14 8q12-5 22 0t21 0v28q-11 5-21 0t-22 0Z'],['#3F4C54','M14 8q5-2 10-2.200v9.500q-5 .2-10 2ZM35 7.700q5 2.300 11 2.200v9.500q-6 .1-11-2.200ZM24 15.300q6 0 11 2.200v9.200q-5-2.200-11-2.200ZM46 19.400q6-.1 11-2v9.200q-5 2-11 2ZM14 26.500q5-2 10-2v9.600q-5 0-10 2ZM35 26.700q5 2.200 11 2v9.500q-6 .2-11-2Z']],
trophy:[['#D8932A','M17 13H7q-1 16 13 19M47 13h10q1 16-13 19',4.200],['#F2B33D','M15 6h34v16q0 18-17 18T15 22Z'],['#D8932A',r(28,38,8,12)],['#8E5B36',r(18,49,28,9,3)],['#FFF1B8',star(32,20,8)]],
target:[['#E5533D',e(30,34,25)],[PP,e(30,34,18.500)],['#E5533D',e(30,34,12.500)],[PP,e(30,34,6.500)],['#4A5860','M30 34L50 14',3],['#F2B33D','M48 16l1-9 8-5 0 6 6 1-6 7Z']],
hands:[[SK,'M10 30V17M16 27V11M22 28V13',5.600],[SK,r(7,25,18,24,8)],[SK,'M42 28V13M48 27V11M54 30V17',5.600],[SK,r(39,25,18,24,8)],[SK,'M24 40l6-6M40 40l-6-6',5.200],['#4E93CC',r(9,46,14,13,3)+r(41,46,14,13,3)],['#F2B33D','M32 5v9M25 8l2 6M39 8l-2 6',2.800]],
cal:[[PP,r(7,11,50,46,6)],['#E5533D','M7 24v-7q0-6 6-6h38q6 0 6 6v7Z'],['#4A5860','M19 6v10M45 6v10',4.400],['#D9CDB4',r(14,30,8,7,1.500)+r(28,30,8,7,1.500)+r(42,30,8,7,1.500)+r(14,43,8,7,1.500)+r(42,43,8,7,1.500)],['#3E8E5A',r(27,42,10,9,2)]],
map:[['#8CCB62','M5 14l18-6v43L5 57Z'],['#F3DFA6','M23 8l18 6v43l-18-6Z'],['#8CC8E8','M41 14l18-6v43l-18 6Z'],['#B5713C','M12 46q10-2 14-12t14-6',2.800],['#E5533D','M48 18q8 0 8 8q0 5-8 13q-8-8-8-13q0-8 8-8Z'],[PP,e(48,26,3)]],
abc:[['#4E93CC',r(4,14,56,38,8)],[PP,'M11 41l5.500-16 5.500 16M13 36h7M28 25v16M28 25h4q4 0 4 4t-4 4h-4h5q4 0 4 4t-4 4h-5M53 28q-3-3-6-3q-5 1-5 8t5 8q3 0 6-3',3]],
blossom:[['#F7A8B0',e(32,15,10.500)+e(48,27,10.500)+e(42,46,10.500)+e(22,46,10.500)+e(16,27,10.500)],['#F6C95B',e(32,33,8)]],
clap:[['#3F4C54',r(6,25,52,32,5)],['#4A5860','M5 15L55 5l2 10L8 25Z'],[PP,'M13 13.500l8-1.600 3 9-8 1.700ZM30 10l8-1.600 3 9-8 1.700ZM46 7l7-1.500 2.500 9-7 1.500Z'],['#F2B33D','M26 33l14 8-14 8Z']],
raise:[[SK,'M50 26V9',8],['#D9775F','M46 58V24h9v34Z'],['#D9775F','M8 60q0-17 21-17q18 0 18 17Z'],['#5B3A28',e(28,26,17,17)],['#F6CFA8',e(28,30,13.500,14)],['#5B3A28','M13 28q0-17 15-17t15 17q-8-1-11-6q-7 6-19 6Z'],eyes(23,34,31,1.900),['#C0604A','M23.500 37q4.500 4 9 0',2]],
refuse:[['#8A6BBE','M10 61q0-18 22-18t22 18Z'],['#5B3A28','M13 40q-2-32 19-32t19 32Z'],['#F6CFA8',e(32,28,14,15)],['#5B3A28','M17 26q1-16 15-16t15 16q-8-1-12-7q-6 7-18 7Z'],[K,'M23 29h5M36 29h5M28 37q4-3 8 0',2.200],[SK,'M14 58L46 42M50 58L18 42',7]],
korea:[[PP,r(4,12,56,40,4)],['#D9CDB4',r(4,12,56,40,4),1.400],['#D9453F','M21 32a11 11 0 0 1 22 0a5.500 5.500 0 0 1-11 0a5.500 5.500 0 0 0-11 0Z'],['#3F6FB0','M43 32a11 11 0 0 1-22 0a5.500 5.500 0 0 1 11 0a5.500 5.500 0 0 0 11 0Z'],['#3F4C54','M9 23l5-6M12 25l5-6M15 27l5-6M55 23l-5-6M52 25l-5-6M49 27l-5-6M9 41l5 6M12 39l5 6M15 37l5 6M55 41l-5 6M52 39l-5 6M49 37l-5 6',1.700]],
bulb:[['#F6C95B','M32 4q20 1 20 20q0 9-8 16q-2 2-2 6H22q0-4-2-6q-8-7-8-16Q12 5 32 4Z'],['#FFF1B8','M20 23q1-9 9-11',3.400],['#B5713C','M27 45l-3-15 8 4 8-4-3 15',2],['#8FA3AD',r(22,46,20,5,2)+r(23,52,18,4,2)+r(27,57,10,4,2)]],
puzzle:[['#5FAF55','M8 20h14q-4-12 6-12t6 12h14v13q12-4 12 6t-12 6v13H34q3-9-6-9t-6 9H8V43q9 3 9-5t-9-6Z'],['#A9DB8E','M13 25h9',3]],
search:[['#8E5B36','M41 41l16 16',8],['#6E7F88',e(26,26,20)],['#CDE8F2',e(26,26,14.500)],[PP,'M17 25q1-7 8-8',3.200]],
sound:[['#6E7F88','M7 24h11L34 10v44L18 40H7q-3 0-3-3V27q0-3 3-3Z'],['#4E93CC','M41 23q6 9 0 18M48 15q12 17 0 34',4.400]],
phones:[['#4A5860','M10 38V31q0-22 22-22t22 22v7',5.600],['#E8604C',r(5,33,14,23,6)+r(45,33,14,23,6)],['#F29C8E',r(9,37,4,14,2)+r(49,37,4,14,2)]],
ruler:[['#F2B33D','M43 5l16 16-38 38L5 43Z'],['#A96E1C','M37 11l6 6M30 18l4 4M23 25l6 6M16 32l4 4M10 39l5 5',2.600]],
teddy:[['#A8703F',e(17,13,7.500)+e(47,13,7.500)],['#B97F4B',e(32,46,17,15)+e(13,43,7,6)+e(51,43,7,6)+e(20,57,7,5)+e(44,57,7,5)],['#C58F5B',e(32,22,18,16)],['#F3D9B4',e(32,27,8.500,6.500)+e(32,48,9.500,8.500)],[K,e(32,24.500,3,2.200)],eyes(24,40,20,2.200),['#E5533D','M32 37l-9-4v8ZM32 37l9-4v8Z']],
star:[['#F2B33D',star(32,34,29)],['#FBE0A0','M22 27l5-1 3-7',3]],
pin:[['#8FA3AD','M27 38L12 56',3.600],['#E5533D','M36 6l22 22-6 3-7 0-8 10q2 7-3 9L14 30q2-5 9-3l10-8 0-7Z'],['#F29C8E','M37 15l9 9',3]],
new:[['#E5533D',r(3,15,58,34,9)],[PP,'M10 40V25l9 15V25M35 25h-8v15h8M27 32h7M41 25l4 15 4.500-12L54 40l4-15',3.200]],
check:[['#3E8E5A',r(6,6,52,52,12)],[PP,'M18 33l10 10 19-22',6.500]],
carrot:[['#5FAF55','M42 21q-4-13 3-17q5 6 2 13q6-7 14-3q-3 9-13 9Z'],['#EC8A3A','M31 16q12-3 17 6q5 11-7 19L12 59q-6 2-5-4l13-30q3-7 11-9Z'],['#C96A22','M24 27l8 5M20 38l7 4M35 36l6 4',2.600]],
ask:[['#E8604C',e(32,32,26)],[PP,'M23 25q1-9 9-9t9 8q0 5-5 8q-4 2-4 7',5.400],[PP,e(32,47.500,3.500)]],
house:[['#F3D39B',r(12,27,40,32,2)],['#CF5F48','M32 5l28 24-5 5-23-19L9 34l-5-5Z'],['#8A5630','M27 59V46q0-5 5-5t5 5v13Z'],['#8CC8E8',r(17,36,8,8,1.500)+r(40,36,8,8,1.500)]],
wave:hand([['#5AA3D6','M7 22q0-8 7-12M57 44q3 8-3 13',3]]),
pray:[[SK,'M31 8q-8 9-10 24L14 45l10 13 8-6V10ZM33 8q8 9 10 24l7 13-10 13-8-6V10Z'],[SD,'M32 11v40',2],['#4E93CC','M14 42l12 15-6 5L7 49ZM50 42L38 57l6 5 13-13Z'],['#F2B33D','M12 14l5 5M52 14l-5 5',3]],
coffee:[['#C98F52','M46 28q13-2 12 8t-15 9',4.600],[PP,'M8 24h40v15q0 17-14 17H22Q8 56 8 39Z'],['#8A5630',e(28,25,20,5)],['#D9CDB4','M8 58h40',3.400],['#B9C6CC','M20 16q-4-4 0-9M29 16q-4-4 0-9M38 16q-4-4 0-9',2.600]],
up:[[SK,'M28 38V11',9],[SK,'M38 34v-4M47 37v-4',8],[SK,r(18,30,34,28,12)],[SK,'M20 46l-8-8',8],[SD,'M34 40v-7M43 41v-6',1.800]],
right:[[SK,'M26 25H53',9],[SK,r(8,20,29,33,12)],[SK,'M22 22l5-10',8],[SK,'M32 35h8M31 44h6',8],[SD,'M26 31h12M26 40h11',1.800]],
pic:[['#B5713C',r(4,9,56,46,5)],['#CDE8F2',r(10,15,44,34,1.500)],['#F6C95B',e(43,24,5)],['#5FAF55','M10 49V41l14-14 12 14 6-6 12 11v3Z']],
printer:[[PP,r(17,5,30,18,2)],['#6E7F88',r(5,20,54,27,6)],['#4A5860',r(13,36,38,5,2)],[PP,r(16,38,32,21,2)],['#B9C6CC','M22 46h20M22 52h13',2.600],['#8CCB62',e(51,28,2.600)]],
save:[['#4E93CC','M6 11q0-5 5-5h36l11 11v36q0 5-5 5H11q-5 0-5-5Z'],[PP,r(17,33,30,25,2)],['#DCE4E8',r(19,6,24,18,2)],['#3F4C54',r(33,9,6,12,1.500)],['#B9C6CC','M23 41h18M23 48h18',2.600]],
link:[['#6E7F88','M28 38q-6-6 0-12l9-9q7-6 13 0t0 13l-5 5',6],['#4E93CC','M36 26q6 6 0 12l-9 9q-7 6-13 0t0-13l5-5',6]],
pinkheart:[['#EE7391','M31 59Q6 42 7 26Q9 13 20 13q7 0 11 7q4-7 11-7q11 0 13 13q1 16-24 33Z'],['#FBC3D0','M14 28q0-8 7-9',3.400],['#F2B33D',star(52,12,9)+star(10,9,6)+star(56,47,6)]],
doc:[[PP,'M12 5h27l14 14v36q0 4-4 4H15q-4 0-4-4V9q0-4 4-4Z'],['#D9CDB4','M39 5l14 14H42q-3 0-3-3Z'],['#5AA3D6','M20 29h24M20 38h24M20 47h15',3]],
basket:[['#8E5B36','M17 30q1-22 15-22t15 22',4.200],['#D9A066','M8 30h48l-6 25q-1 4-5 4H19q-4 0-5-4Z'],['#F0C48A',r(5,26,54,8,3)],['#A8703F','M20 38l3 17M32 38v17M44 38l-3 17M13 46h38',2.200]],
bars:[[PP,r(5,6,54,52,6)],['#5AA3D6',r(14,31,9,19,2)],['#F2B33D',r(27.500,17,9,33,2)],['#E5533D',r(41,25,9,25,2)],['#B9C6CC','M11 53h42',2.600]],
plus:[['#3E8E5A','M32 12v40M12 32h40',9]],
tools:[['#8FA3AD','M22 18v-5q0-4 4-4h12q4 0 4 4v5',4.600],['#E5533D',r(4,18,56,38,5)],['#B23F2E',r(4,32,56,5)],['#F6C95B',r(14,29,8,11,2)+r(42,29,8,11,2)]]
};
Object.keys(J).forEach(function(k){I[k]=J[k];});
function rgb(h){return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];}
function mix(a,b,t){return 'rgb('+a.map(function(v,i){return Math.round(v+(b[i]-v)*t);}).join()+')';}
var P={},DK=[96,56,24],LT=[226,184,128];
function path(k){return P[k]||(P[k]=I[k].map(function(s){return new Path2D(s[1]);}));}
// 색은 위가 밝고 아래가 살짝 어두운 동화책 느낌, 'wood'는 나무에 새긴 갈색 한 가지
function draw(c,k,x,y,s,mode){if(!I[k])return false;if(!mode&&cell(c,k,x,y,s))return true;var p=path(k);c.save();c.translate(x-s/2,y-s/2);c.scale(s/64,s/64);c.lineCap=c.lineJoin='round';
  I[k].forEach(function(q,i){var v=rgb(q[0]),f;
    if(mode==='wood'){var l=(v[0]*.3+v[1]*.59+v[2]*.11)/255;f=mix(DK,LT,Math.max(0,Math.min(1,(l-.2)/.8)));}
    else{f=c.createLinearGradient(20,4,40,60);f.addColorStop(0,mix(v,[255,255,255],.14));f.addColorStop(.5,mix(v,v,0));f.addColorStop(1,mix(v,[70,30,20],.13));}
    if(q[2]){c.strokeStyle=f;c.lineWidth=q[2];c.stroke(p[i]);}else{c.fillStyle=f;c.fill(p[i]);}});
  c.restore();return true;}
var U={};
function url(k,mode){var u=k+(mode||'');if(U[u])return U[u];var v=document.createElement('canvas');v.width=v.height=132;if(!mode&&cell(v.getContext('2d'),k,66,66,124))return U[u]=v.toDataURL();if(!draw(v.getContext('2d'),k,66,66,126,mode))return '';return U[u]=v.toDataURL();}
// 주제 이모지 → 새 그림(앱 여러 곳에서 같이 씀). 모르는 이모지는 그대로
var EM={'🐻':'animals','🚗':'vehicles','🎄':'christmas','🍎':'food','🌈':'colors','🔢':'numbers','👨‍👩‍👧':'family','🌙':'bedtime','😊':'feelings','👣':'body','🐛':'bugs','🦖':'dinosaurs','🌱':'nature','🌦':'weather-seasons','🐶':'pets','🚜':'farm','🌊':'ocean','👻':'monsters','🎃':'halloween','🎶':'songs-rhymes','🏫':'school-friends','🛁':'daily-routine','🔀':'opposites-concepts','🎨':'imagination'};
function key(em){return EM[String(em||'').replace(/\uFE0F/g,'').trim()]||'';}
function tag(em){var k=key(em),u=k&&url(k);return u?'<img src="'+u+'" alt="" style="width:1.3em;height:1.3em;vertical-align:-.28em;display:inline-block">':String(em||'').replace(/[&<>"]/g,'');}
// 그림(canvas) 글줄: 앞글 + 주제 그림 + 뒷글을 한 줄로(왼쪽·가운데 맞춤 그대로)
function text(c,pre,em,post,x,y,fs,disc){var k=key(em)||key2(em);if(!k){c.fillText(pre+(em||'')+post,x,y);return;}
  var a=c.measureText(pre).width,s=fs*1.25,w=a+s+c.measureText(post).width,al=c.textAlign;if(al==='center')x-=w/2;c.textAlign='left';c.fillText(pre,x,y);if(disc){c.save();c.fillStyle='#FFFDF6';c.beginPath();c.arc(x+a+s/2,y-fs*.36,s*.62,0,7);c.fill();c.restore();}draw(c,k,x+a+s/2,y-fs*.36,disc?s*.88:s);c.fillText(post,x+a+s,y);c.textAlign=al;}
// 화면 글 속 이모지를 새 그림으로(앱 안에서만 켬: NaiteIcon.auto()). 새로 그려지는 화면도 그대로 따라감.
// 글자는 지우지 않고 data-em에 남겨 통계 이름(NaiteIcon.textOf)은 예전과 같음
var EM2={'📚':'books','📖':'book','📗':'bookg','📘':'bookb','🏅':'medal','🎖':'medal','🥇':'gold','🥈':'silver','🥉':'bronze','💬':'talk','🛒':'cart','🔔':'bell','🎓':'grad','🔁':'repeat','📦':'box','📝':'memo','😆':'laugh','😴':'sleep','💛':'heart','📲':'phone','📤':'share','✏':'pencil','🎉':'party','📷':'camera','📸':'camera','👍':'thumb','🗣':'speak','✍':'write','🌍':'globe','🌙':'moonstar','🎵':'note','👶':'baby','🧒':'child','🧑':'person','🔒':'lock','📋':'clip','📢':'horn','🎁':'gift','🏁':'flag','🏆':'trophy','🎯':'target','🙌':'hands','📅':'cal','🗺':'map','🔤':'abc','🌸':'blossom','🎬':'clap','🙋':'raise','🙅‍♀':'refuse','🇰🇷':'korea','💡':'bulb','🧩':'puzzle','🔍':'search','🔎':'search','🔊':'sound','🎧':'phones','📏':'ruler','🧸':'teddy','⭐':'star','🌟':'star','📌':'pin','🆕':'new','✅':'check','🥕':'carrot','❓':'ask','🏠':'house','👋':'wave','🙏':'pray','☕':'coffee','👆':'up','👉':'right','🖼':'pic','🖨':'printer','💾':'save','🔗':'link','🧰':'tools','📄':'doc','💖':'pinkheart','🧺':'basket','📊':'bars','➕':'plus','🌱':'gift0','🌿':'gift1','🌳':'gift2','🏡':'gift3'};
function key2(em){em=String(em).replace(/\uFE0F/g,'');return EM2[em]||EM[em]||'';}
var RX=new RegExp('(?:'+Object.keys(EM).concat(Object.keys(EM2)).sort(function(a,b){return b.length-a.length;}).join('|')+')\\uFE0F?','g'),CSSD={},STY=null;
function cls(k){if(!CSSD[k]){CSSD[k]=1;STY.appendChild(document.createTextNode('.ni-'+k+'{background-image:url('+url(k)+')}\n'));}return 'ni-'+k;}
function swap(n){var t=n.nodeValue,p=n.parentNode;if(!p||!t||t.length>20000)return;RX.lastIndex=0;if(!RX.test(t))return;RX.lastIndex=0;
  if(p.closest('script,style,textarea,option,title,svg,[contenteditable],[data-noicon]'))return;
  var w=document.createElement('n-t'),at=0,m,x;
  while(m=RX.exec(t)){if(m.index>at)w.appendChild(document.createTextNode(t.slice(at,m.index)));x=document.createElement('n-i');x.className=cls(key2(m[0]));x.setAttribute('data-em',m[0]);x.setAttribute('aria-hidden','true');w.appendChild(x);at=m.index+m[0].length;}
  if(at<t.length)w.appendChild(document.createTextNode(t.slice(at)));p.replaceChild(w,n);if(w.querySelector('.ni-cart')){var g=getComputedStyle(p).color.match(/\d+/g);if(g&&+g[0]>225&&+g[1]>225)w.className='ni-on';}}
function scan(r){if(r.nodeType===3)return swap(r);if(r.nodeType!==1&&r.nodeType!==9)return;var w=document.createTreeWalker(r,4),L=[],n;while(n=w.nextNode())L.push(n);L.forEach(swap);}
function auto(){look();if(STY||!window.MutationObserver)return;STY=document.createElement('style');STY.textContent='n-t{display:inline}n-i{display:inline-block;width:1.3em;height:1.3em;vertical-align:-.28em;background:center/contain no-repeat;pointer-events:none}.ni-on n-i{filter:drop-shadow(0 0 .6px #fff) drop-shadow(0 0 .6px #fff) drop-shadow(0 0 .6px #fff)}';document.head.appendChild(STY);
  new MutationObserver(function(M){M.forEach(function(m){if(m.type==='characterData')swap(m.target);else [].forEach.call(m.addedNodes,function(n){if(n.isConnected)scan(n);});});}).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
  if(document.body)scan(document.body);}
function textOf(el){var o='';(function g(n){[].forEach.call(n.childNodes,function(c){if(c.nodeType===3)o+=c.nodeValue;else if(c.nodeType===1){if(c.tagName==='N-I')o+=c.getAttribute('data-em');else g(c);}});})(el);return o;}
/* ── 앱 전체 마감(2026-12-24 운영자 '전반적인 퀄리티'): 3D 아이콘 · 안 잘리는 표지 · 버튼·카드 입체감 · 줄바꿈. auto()를 부르는 앱 화면에만 적용 ── */
var A3=null,K3='animals,vehicles,christmas,food,colors,numbers,family,bedtime,feelings,body,bugs,dinosaurs,nature,weather-seasons,pets,farm,ocean,monsters,halloween,songs-rhymes,school-friends,daily-routine,opposites-concepts,imagination,books,book,bookg,bookb,medal,gold,silver,bronze,talk,cart,bell,grad,repeat,box,memo,laugh,sleep,heart,phone,share,pencil,party,camera,thumb,speak,write,globe,moonstar,note,baby,child,person,lock,clip,horn,gift,flag,trophy,target,hands,cal,map,abc,blossom,clap,raise,refuse,korea,bulb,puzzle,search,sound,phones,ruler,teddy,star,pin,new,check,carrot,ask,house,wave,pray,coffee,up,right,pic,printer,save,link,pinkheart,doc,basket,bars,plus,tools'.split(','),N3={},S3=(document.currentScript&&document.currentScript.src)||'';
K3.forEach(function(k,i){N3[k]=i;});
function cell(c,k,x,y,s){var i=N3[k];if(!A3||i==null)return false;var z=s*68/64;c.imageSmoothingQuality='high';c.drawImage(A3,i%11*144,(i/11|0)*144,144,144,x-z/2,y-z/2,z,z);return true;}
function load3(){if(A3||!S3||load3.on)return;load3.on=1;var m=new Image();m.onload=function(){A3=m;var old={};Object.keys(U).forEach(function(u){if(N3[u]!=null){old[U[u]]=u;delete U[u];}});
  document.querySelectorAll('img').forEach(function(x){var k=old[x.getAttribute('src')];if(k)x.src=url(k);});
  if(STY)STY.textContent=STY.textContent.replace(/\.ni-([\w-]+)\{background-image:url\([^)]*\)\}/g,function(a,k){return '.ni-'+k+'{background-image:url('+url(k)+')}';});};
  m.src=S3.replace(/c120-icons\.js.*$/,'icons3d.webp?v=20261224f');}
var CVR={},CVS=0;try{CVR=JSON.parse(localStorage.getItem('naite_cvr')||'{}');}catch(e){}
function ck(m){return (m.currentSrc||m.src||'').split('?')[0].slice(-44);}
// 표지: 자리 크기는 그대로 두고 책 비율대로(가로로 넓은 책은 낮게 세워 둠) — 제목이 잘려 보이지 않게
function fit(m){
  if(m._f===m.src)return;var s=m.src||'';if(!s||/^(data|blob):|ytimg|ads-partners|\/photo|icons3d/.test(s)||m.closest('.ph,.vid,.sd-vid,.thumb,.oq-st,[data-nofit]'))return;
  if(m._f)[m,m.parentElement].forEach(function(b){if(b&&b._o!=null){b.setAttribute('style',b._o);b._o=null;}}); // 같은 자리에 다른 책이 들어온 경우
  var r=CVR[ck(m)];if(!r)return;var w=m.offsetWidth,h=m.offsetHeight;if(!w||!h){if(IO)IO.observe(m);return;}
  var c=getComputedStyle(m);if(c.objectFit!=='cover')return;var t=w/h;if(t<.55||t>1.05){m._f=m.src;return;}
  var p=m.parentElement,b=p&&Math.abs(p.offsetWidth-w)<7&&Math.abs(p.offsetHeight-h)<7?p:m,q=b.parentElement;w=b.offsetWidth;h=b.offsetHeight;t=w/h;m._f=m.src;
  if(r>t*1.04){var n=Math.round(Math.max(h*.5,w/r)),g=h-n,cs=getComputedStyle(b),mt=parseFloat(cs.marginTop)||0,mb=parseFloat(cs.marginBottom)||0,R=b.getBoundingClientRect(),row=q&&[].some.call(q.children,function(x){if(x===b||x.querySelector('img:not([src^="data:"])')||x.tagName==='IMG')return false;var y=x.getBoundingClientRect();return y.width>40&&y.left>=R.right-2&&y.top<R.bottom&&y.bottom>R.top;}); // 표지 옆에 글이 있는 줄인지
    
    b._o=b._o||b.getAttribute('style')||'';b.style.height=n+'px';b.style.minHeight='0';b.style.aspectRatio='auto';if(row&&h>66)b.style.alignSelf='start';else if(row){b.style.alignSelf='center';b.style.marginTop=mt+Math.floor(g/2)+'px';b.style.marginBottom=mb+Math.ceil(g/2)+'px';}else{b.style.alignSelf='end';b.style.marginTop=mt+g+'px';}}
  else if(r<t*.9){if(b===m){m.style.objectFit='contain';return;}b._o=b._o||b.getAttribute('style')||'';var nw=Math.round(h*r),sd=(w-nw)/2;b.style.width=nw+'px';b.style.height=h+'px';b.style.flex='none';b.style.aspectRatio='auto';b.style.marginLeft=(parseFloat(getComputedStyle(b).marginLeft)||0)+sd+'px';b.style.marginRight=(parseFloat(getComputedStyle(b).marginRight)||0)+sd+'px';}}
var IO=window.IntersectionObserver&&new IntersectionObserver(function(E){E.forEach(function(e){if(e.isIntersecting){IO.unobserve(e.target);fit(e.target);}});},{rootMargin:'400px'});
function seen(m){if(m.naturalWidth>30&&m.naturalHeight>30){var k=ck(m),v=Math.round(m.naturalWidth/m.naturalHeight*1000)/1000;if(CVR[k]!==v){CVR[k]=v;clearTimeout(CVS);CVS=setTimeout(function(){try{var K=Object.keys(CVR);if(K.length>900)K.slice(0,300).forEach(function(x){delete CVR[x];});localStorage.setItem('naite_cvr',JSON.stringify(CVR));}catch(e){}},900);}}fit(m);}
function look(){if(look.on)return;look.on=1;load3();
  var d=document,s=d.createElement('style'),pri='.sd-nexttop .go,.czA .go,.wsec.winst .go,.bt .on,.bt .A,.td-main,.td-menu button.pri,.installbtn,.sd-nextm,.sd-nextl .go,.h120 .bt a,.hm-gb a,.hmn .go,.aft .go,.aft .nb a,.hmn .ag button.on,.rl-sheet .pri,.sv-pop .sv-go,.rv-install,.rs-share,.rk-btn.fill,.st-share,.sd-join button,.sd-gb button,.gcard .ggo,.fr1 .pri,.wpop>.pri,.ms-first button,.ms-chips button.on,.njoin button,.rs-pop .row button.pri,.jump button.on,.hero .buy,.closed a,.age button.on,.tys button.on,.rkt button.on,.oq-ft .r .on,.bd-buy,.bp-gb,.pushbox .wbtn.pb-on';
  s.textContent=':root{--shadow:0 0 0 .5px rgba(60,48,28,.05),0 1px 1px rgba(60,48,28,.05),0 3px 6px -1px rgba(60,48,28,.07),0 14px 28px -10px rgba(60,48,28,.16)!important;--sh:var(--shadow)}'+
   'body{word-break:keep-all;overflow-wrap:anywhere;-webkit-tap-highlight-color:transparent}p,li,small,dd,blockquote{text-wrap:pretty}.nitem .nb{word-break:keep-all}h1,h2,h3,.sd-nexttop b{text-wrap:balance}input:focus-visible,textarea:focus-visible{outline:2px solid #245648;outline-offset:1px}'+
   pri+'{background-image:linear-gradient(180deg,rgba(255,255,255,.17),rgba(255,255,255,.03) 48%,rgba(0,0,0,.09));box-shadow:inset 0 1px 0 rgba(255,255,255,.26),inset 0 -1px 0 rgba(0,0,0,.12),0 1px 2px rgba(40,30,15,.18),0 5px 12px -5px rgba(40,30,15,.38)}'+
   'button,a.btn,[role=button]{transition:transform .16s cubic-bezier(.2,.8,.3,1.2),box-shadow .16s,background-color .16s,border-color .16s}'+pri.replace(/([^,]+)/g,'$1:active')+'{transform:scale(.965)}'+
   '@keyframes lkIn{from{opacity:0}to{opacity:1}}[id^="v-"]:not([hidden]){animation:lkIn .24s ease-out}'+
   '@media (prefers-reduced-motion:reduce){[id^="v-"]:not([hidden]){animation:none}button{transition:none}}';
  (d.body||d.head).appendChild(s);
  d.addEventListener('load',function(e){var t=e.target;if(t&&t.tagName==='IMG')seen(t);},true);
  function sc(n){if(n.nodeType!==1)return;if(n.tagName==='IMG')n.complete?seen(n):fit(n);else n.querySelectorAll('img').forEach(function(m){m.complete&&m.naturalWidth?seen(m):fit(m);});}
  if(window.MutationObserver)new MutationObserver(function(M){M.forEach(function(m){m.addedNodes.forEach(sc);});}).observe(d.documentElement,{childList:true,subtree:true});
  sc(d.documentElement);
  var W0=innerWidth;addEventListener('resize',function(){if(innerWidth===W0)return;W0=innerWidth;d.querySelectorAll('img').forEach(function(m){if(!m._f)return;[m,m.parentElement].forEach(function(b){if(b&&b._o!=null){b.setAttribute('style',b._o);b._o=null;}});m._f='';});sc(d.documentElement);});}
window.NaiteIcon={auto:auto,textOf:textOf,key:key,tag:tag,text:text,draw:draw,url:url,has:function(k){return !!I[k];},keys:Object.keys(I)};
})();
