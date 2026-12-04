import chess, chess.engine, chess.pgn, io, math
pgn="""1. h4 e5 2. Rh3 Nc6 3. Re3 Bc5 4. d4 Bxd4 5. Nf3 Bxe3 6. Bxe3 e4 7. Bg5 f6 8. Bf4 exf3 9. gxf3 Nge7 10. Nc3 O-O 11. Ne4 f5 12. Ng5 h6 13. Nh3 d5 14. Qd3 b6 15. Qc3 d4 16. Qc4+ Rf7 17. Rd1 h5 18. e3 Be6 19. Qxe6 Qd5 20. Qxd5 Nxd5 21. Bd6 Ncb4 22. Rxd4 Nxc2+ 23. Kd2 Nxd4 24. exd4 cxd6 25. Bc4 Re7 26. Bxd5+ Kh7 27. Ng5+ Kg6 28. f4 a5 29. b3 Rc8 30. a4 Ree8 31. Kd3 Kf6 32. Nf7 Rc1 33. Nxd6 Ree1 34. Ne4+ Ke7 35. Ng3 Rcd1+ 36. Kc2 Rxd4 37. Nxf5+ Kf6 38. Nxd4 g5 39. hxg5+ Kg6 40. f5+ Kxg5 41. Nf3+ Kf4 42. f6 Re2+ 43. Kd3 Re8 44. f7 Rf8 45. Nd4 h4 46. Nc6 h3 47. Na7 h2 48. Nb5 Rxf7 49. Nd4 Ke5 50. Nf3+ Kxd5 51. Nxh2 Rxf2 52. Ng4 Rf3+ 53. Ke2 Ke4 54. Nh2 Rxb3 55. Ng4 Rb2+ 56. Kd1 Kd3 57. Nf2+ Kc3 58. Nd3 Ra2 0-1"""
g=chess.pgn.read_game(io.StringIO(pgn))
e=chess.engine.SimpleEngine.popen_uci("/usr/games/stockfish")
e.configure({"Threads":2,"Hash":128})
lim=chess.engine.Limit(depth=11)
def cp(info):
    return info["score"].white().score(mate_score=10000)
def wp(c):
    c=max(-1000,min(1000,c));return 50+50*(2/(1+math.exp(-0.00368208*c))-1)
b=g.board();rows=[]
nodes=list(g.mainline())
evs=[];best=[]
i0=e.analyse(b,lim);evs.append(cp(i0));best.append(i0["pv"][0])
for n in nodes:
    b.push(n.move)
    if b.is_game_over(): evs.append(10000 if b.is_checkmate() and b.turn==chess.BLACK else (-10000 if b.is_checkmate() else 0)); best.append(None)
    else:
        i=e.analyse(b,lim);evs.append(cp(i));best.append(i["pv"][0])
e.quit()
b=g.board();tot={}
print("ply san evB evA loss(win%) bestUCI playedUCI")
cnt={"w":{},"b":{}}
for k,n in enumerate(nodes):
    w=(k%2==0);m=n.move
    bw=wp(evs[k]) if w else 100-wp(evs[k]);aw=wp(evs[k+1]) if w else 100-wp(evs[k+1])
    loss=0 if m==best[k] else max(0,bw-aw)
    cls="best" if m==best[k] else ("good/exc" if loss<=5 else "inacc" if loss<=10 else "mistake" if loss<=15 else "blunder" if loss<=20 else "BLUNDER>20")
    side="w" if w else "b"
    cnt[side][cls]=cnt[side].get(cls,0)+1
    print(f"{k//2+1}{'.' if w else '...'} {b.san(m):7} {evs[k]:6} {evs[k+1]:6} {loss:5.1f} {best[k].uci()} {m.uci()} {cls}")
    b.push(m)
print(cnt)
