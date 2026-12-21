import 'board.dart';

const footballClubIds={
  'psg','om','ol','monaco','lille','lens','asse','rennes','nantes','bordeaux',
  'real','barca','atleti','liverpool','united','city','arsenal','chelsea',
  'bayern','dortmund','juve','milan','inter','napoli','benfica','porto'
};
String footballClubId(dynamic value)=>value is String && footballClubIds.contains(value)?value:'';

class OnlineMatch {
  final String mode;
  final List<String> names;
  final List<String> clubs=['',''];
  final List<int> scores;
  final List<List<int>> marks = [List.filled(7,0),List.filled(7,0)];
  final List<DartHit> turn = [];
  List<DartHit> last = [];
  int player = 0;
  int? winner;
  int startScore = 0;
  String? notice;
  static const cricket = [20,19,18,17,16,15,25];

  OnlineMatch(this.mode, String first, String second)
    : names=[first,second], scores=mode=='Cricket' ? [0,0] : [int.parse(mode),int.parse(mode)];

  void play(DartHit hit) {
    if (winner != null) return;
    if (turn.isEmpty) startScore=scores[player];
    notice=null;
    turn.add(hit);
    if (mode=='Cricket') {
      final i=cricket.indexOf(hit.number);
      if (i>=0) {
        final count=marks[player][i];
        final sum=count+hit.multiplier;
        marks[player][i]=sum>3?3:sum;
        if (marks[1-player][i]<3 && sum>3) scores[player]+=(sum-3)*hit.number;
      }
      bool closed(int p)=>marks[p].every((v)=>v==3);
      if (closed(player) && (scores[player]>=scores[1-player] || closed(1-player))) {
        winner=scores[player]>=scores[1-player]?player:1-player;
        return;
      }
    } else {
      final remaining=scores[player]-hit.points;
      if (remaining<0 || remaining==1 || (remaining==0 && !hit.isDouble)) {
        scores[player]=startScore;
        notice='Tour annulé';
        endTurn();
        return;
      }
      scores[player]=remaining;
      if (remaining==0) { winner=player; return; }
    }
    if (turn.length==3) endTurn();
  }

  void endTurn() { last=List.of(turn); turn.clear(); player=1-player; }

  Map<String,dynamic> toJson() => {
    'mode':mode,'names':names,'clubs':clubs,'scores':scores,'marks':marks,'player':player,
    'winner':winner,'notice':notice,
    'turn':turn.map((h)=>h.label).toList(),'last':last.map((h)=>h.label).toList()
  };
}

bool validHit(int n,int m) =>
  (n==0 && m==1) || (n>=1 && n<=20 && m>=1 && m<=3) || (n==25 && (m==1 || m==2));

