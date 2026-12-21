import 'dart:math' as math;

class DartHit {
  final int number;
  final int multiplier;
  const DartHit(this.number, this.multiplier);
  int get points => number * multiplier;
  bool get isDouble => multiplier == 2;
  String get label => number == 0 ? 'Raté' : number == 25
      ? (multiplier == 2 ? 'Double bull' : 'Bull')
      : '${multiplier == 3 ? 'T' : multiplier == 2 ? 'D' : 'S'}$number';
}

const boardNumbers = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];

DartHit hitAt(double x, double y) {
  final r = math.sqrt(x*x+y*y);
  if (r > 1 || r < 0) return const DartHit(0, 1);
  if (r < 0.0374) return const DartHit(25, 2);
  if (r < 0.0935) return const DartHit(25, 1);
  final angle = (math.atan2(x, -y) + math.pi/20 + 2*math.pi) % (2*math.pi);
  final n = boardNumbers[(angle/(math.pi/10)).floor() % 20];
  final m = r >= 0.953 ? 2 : (r >= 0.582 && r <= 0.629 ? 3 : 1);
  return DartHit(n, m);
}

