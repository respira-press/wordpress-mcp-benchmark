<?php
// Generates 3 deterministic PNGs (needs GD). Usage: php make-images.php <outdir>
$out = $argv[1];
foreach ([['pine',[34,87,60]],['sky',[70,130,180]],['sand',[210,180,140]]] as [$n,$c]) {
  $im = imagecreatetruecolor(1200,800); $col = imagecolorallocate($im,$c[0],$c[1],$c[2]);
  imagefill($im,0,0,$col); $w = imagecolorallocate($im,255,255,255);
  imagestring($im,5,540,390,"bench-$n",$w); imagepng($im,"$out/bench-$n.png"); imagedestroy($im);
}
