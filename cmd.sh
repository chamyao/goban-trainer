# modern pro styles (the user: "modern pros as style"): Lee Sedol, Iyama Yuta, Park Junghwan, Ke Jie, Choi Jeong,
# Shin Jinseo from yenw/computer-go-dataset's professional games (2000-2017, McCune-Reischauer names); each fine-tuned
# 6,000 steps from run 2 (the 7k tier) and from step 22,500 (the 10k tier), as the first seven were.
cd ~/goban
nvidia-smi --query-gpu=name --format=csv,noheader; df -h ~ | tail -1
cat > modern.sh <<'ST'
#!/bin/bash
cd ~/goban; say() { echo "[$(date -u +%H:%M:%S)] $*"; }
BF=$(python3 -c "import torch; print('--bf16' if torch.cuda.is_bf16_supported() else '')")
P="leesedol iyama parkjunghwan kejie choijeong shinjinseo"
declare -A NAME=([leesedol]="Yi Se-tol" [iyama]="Iyama Yuta" [parkjunghwan]="Pak Cheong-hwan" [kejie]="Ke Jie" [choijeong]="Ch'oe Cheong" [shinjinseo]="Sin Chin-seo")
mkdir -p modern/sgf modern/pro base mstyles
if [ ! -f modern/pro/shinjinseo-val.npz ]; then
  say "data: yenw professional 2000+"
  curl -sSfL -o modern/pro2000.zip https://github.com/yenw/computer-go-dataset/raw/master/Professional/pro2000+.zip
  python3 -c "import zipfile;zipfile.ZipFile('modern/pro2000.zip').extractall('modern')"
  python3 - <<'PY'
n=0
for i,l in enumerate(open('modern/pro2000+.txt',encoding='utf-8',errors='ignore')):
    l=l.strip()
    if l.startswith('(;'): open(f'modern/sgf/{i:06d}.sgf','w').write(l); n+=1
print('sgf files', n)
PY
  for s in $P; do python3 proprep.py "${NAME[$s]}" modern/pro/$s modern/sgf & done; wait
fi
[ -f base/run2.pt ] || cp ck/run2-gpu/latest.pt base/run2.pt
[ -f base/b22500.pt ] || python3 ck/eval/bin2pt.py ck/run1-gpu/m0022500.bin base/b22500.pt
for b in run2 b22500; do for s in $P; do
  say "$s from $b"
  python3 train.py modern/pro/$s-train.npz mstyles/$s-$b --init base/$b.pt --val modern/pro/$s-val.npz --steps 6000 --batch 256 --lr 0.005 --every 1000 --threads 4 --device cuda $BF > mstyles/$s-$b.log 2>&1 || say "$s $b failed"
done; done
mkdir -p ck/modern
python3 - > ck/modern/curves.txt <<'PY'
import json
for b in ("run2","b22500"):
    for s in "leesedol iyama parkjunghwan kejie choijeong shinjinseo".split():
        try: rs=[json.loads(l) for l in open(f"mstyles/{s}-{b}/log.jsonl")]
        except Exception as e: print(b,s,"missing",e); continue
        print(f"{b:6s} {s:13s} "+" ".join(f"{r['step']}:{r['val_pol']:.4f}/{100*r['val_acc']:.1f}" for r in rs if r['step']%1000==0))
PY
for b in run2 b22500; do for s in $P; do for st in 4000 6000; do
  f=mstyles/$s-$b/m$(printf %07d $st).pt; [ -f $f ] && python3 export.py $f ck/modern/$s-$b-m$st.bin > /dev/null; done; done; done
cd ck && git fetch -q origin ownnet-checkpoints && git reset -q --soft origin/ownnet-checkpoints; git add -A modern && git -c user.name=gpu-run -c user.email=gpu-run@users.noreply.github.com commit -q -m "Modern pro style copies (7k from run 2, 10k from step 22,500)" && git push -q "https://x-access-token:$(cat ../.token)@github.com/chamyao/goban-trainer.git" HEAD:ownnet-checkpoints && say "pushed"
say "done"
ST
chmod +x modern.sh; nohup ./modern.sh > modern.log 2>&1 &
sleep 60; cat modern.log; ls modern | head
