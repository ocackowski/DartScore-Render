import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import '../lib/board.dart';
import '../lib/match.dart';

final rooms=<String,Room>{};
final random=Random.secure();
String code(int length) {
  const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return List.generate(length,(_)=>chars[random.nextInt(chars.length)]).join();
}

class Room {
  final String id;
  final OnlineMatch match;
  final List<String> tokens=[code(24),code(24)];
  final List<Peer?> peers=[null,null];
  bool joined=false;
  DateTime touched=DateTime.now();
  Room(this.id,this.match);
  bool get ready => joined && peers.every((p)=>p!=null);
  void broadcast() {
    touched=DateTime.now();
    for(final p in peers) {
      p?.send({'type':'state','ready':ready,'match':match.toJson()});
    }
  }
}

class Peer {
  final WebSocket socket;
  Room? room;
  int? seat;
  Peer(this.socket);
  void send(Map<String,dynamic> message) {
    if(socket.readyState==WebSocket.open) socket.add(jsonEncode(message));
  }
  void error(String text)=>send({'type':'error','message':text});
  void attach(Room r,int i) {
    room=r; seat=i; r.peers[i]=this;
    send({'type':'welcome','code':r.id,'seat':i,'token':r.tokens[i]});
    r.broadcast();
  }
  void receive(dynamic data) {
    try {
      if(data is! String || data.length>4096) { error('Message invalide'); return; }
      final m=jsonDecode(data);
      if(m is! Map) { error('Message invalide'); return; }
      final type=m['type'];
      if(type=='create' || type=='join' || type=='resume') {
        if(room!=null) { error('Déjà dans une partie'); return; }
        final name=(m['name'] is String ? m['name'] as String : '').trim();
        if(type!='resume' && (name.isEmpty || name.length>30)) { error('Nom invalide'); return; }
        if(type=='create') {
          final mode=m['mode'];
          if(!['301','501','701','Cricket'].contains(mode)) { error('Mode invalide'); return; }
          String id=code(6);
          while(rooms.containsKey(id)) { id=code(6); }
          final r=Room(id,OnlineMatch(mode as String,name,'En attente'));
          r.match.setClub(0,m['club'],m['clubDetails']);
          rooms[id]=r; attach(r,0); return;
        }
        final r=rooms[(m['code'] as String? ?? '').trim().toUpperCase()];
        if(r==null) { error('Partie introuvable'); return; }
        if(type=='resume') {
          final i=r.tokens.indexOf(m['token']);
          if(i<0 || r.peers[i]!=null || (i==1 && !r.joined)) { error('Reconnexion impossible'); return; }
          attach(r,i); return;
        }
        if(r.joined) { error('Partie complète'); return; }
        r.joined=true; r.match.names[1]=name; r.match.setClub(1,m['club'],m['clubDetails']); attach(r,1); return;
      }
      final r=room;
      if(r==null) { error('Rejoignez une partie'); return; }
      if(type=='hit') {
        if(!r.ready || r.match.player!=seat || r.match.winner!=null) {
          error('Ce n’est pas votre tour'); r.broadcast(); return;
        }
        final n=m['number'], mult=m['multiplier'];
        if(n is! int || mult is! int || !validHit(n,mult)) { error('Coup invalide'); r.broadcast(); return; }
        r.match.play(DartHit(n,mult)); r.broadcast();
      } else if(type=='leave') {
        rooms.remove(r.id);
        for(final p in r.peers) {
          if(p!=null) {
            p.send({'type':'closed','message':'La partie a été quittée.'});
            p.room=null; p.seat=null;
          }
        }
        r.peers.fillRange(0,2,null);
      }
    } catch (_) { error('Message illisible'); }
  }
  void disconnect() {
    final r=room, i=seat;
    if(r!=null && i!=null && identical(r.peers[i],this)) {
      r.peers[i]=null; r.broadcast();
    }
    room=null; seat=null;
  }
}

Future<void> main() async {
  final port=int.tryParse(Platform.environment['PORT'] ?? '') ?? 8080;
  final server=await HttpServer.bind(InternetAddress.anyIPv4,port);
  stdout.writeln('Dart Score écoute sur le port $port');
  Timer.periodic(const Duration(minutes:10),(_){
    final cutoff=DateTime.now().subtract(const Duration(hours:2));
    final expired=rooms.values.where((r)=>r.peers.every((p)=>p==null) && r.touched.isBefore(cutoff)).map((r)=>r.id).toList();
    for(final id in expired) { rooms.remove(id); }
  });
  await for(final request in server) {
    if(!WebSocketTransformer.isUpgradeRequest(request)) {
      final assets = <String, String>{
        '/':'index.html', '/index.html':'index.html', '/app.js':'app.js', '/local.js':'local.js', '/camera.js':'camera.js',
        '/account.js':'account.js', '/supabase-config.js':'supabase-config.js',
        '/club.js':'club.js', '/teams.js':'teams.js', '/score_ai.js':'score_ai.js',
        '/style.css':'style.css', '/manifest.json':'manifest.json',
        '/sw.js':'sw.js', '/icon-192.png':'icon-192.png', '/icon-512.png':'icon-512.png',
      };
      final asset = assets[request.uri.path];
      if (asset == null) {
        request.response.statusCode=HttpStatus.notFound;
        await request.response.close(); continue;
      }
      var file=File('web/$asset');
      if (!file.existsSync()) {
        file=File('${File(Platform.resolvedExecutable).parent.path}/web/$asset');
      }
      if (!file.existsSync()) {
        request.response.statusCode=HttpStatus.notFound;
        await request.response.close(); continue;
      }
      final extension=asset.split('.').last;
      final types=<String,String>{'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8',
        'css':'text/css; charset=utf-8','json':'application/manifest+json','png':'image/png'};
      request.response.headers.set(HttpHeaders.contentTypeHeader,types[extension]!);
      request.response.add(await file.readAsBytes());
      await request.response.close(); continue;
    }
    try {
      final socket=await WebSocketTransformer.upgrade(request);
      final peer=Peer(socket);
      socket.listen(peer.receive,onDone:peer.disconnect,onError:(_)=>peer.disconnect(),cancelOnError:true);
    } catch (_) { }
  }
}

