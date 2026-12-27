#!/usr/bin/env bash
# يُشغَّل بعد: npx cap add android
# - يجعل اللعبة بالطول فقط (Portrait)
# - يُخفي شريط الحالة (الشبكة/البطارية) وأزرار التنقل (Immersive Sticky)
# - يبقي الشاشة مضاءة أثناء اللعب ويدعم شاشات النوتش
set -euo pipefail
MANIFEST=android/app/src/main/AndroidManifest.xml
JAVA_DIR=android/app/src/main/java/com/nuqta/snowsurvivor

sed -i 's#<activity#<activity android:screenOrientation="portrait"#' "$MANIFEST"

cat > "$JAVA_DIR/MainActivity.java" <<'JAVA'
package com.nuqta.snowsurvivor;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams lp = getWindow().getAttributes();
      lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(lp);
    }
    hideSystemUi();
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideSystemUi();
  }

  private void hideSystemUi() {
    getWindow().getDecorView().setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_FULLSCREEN
        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
  }
}
JAVA
echo "Android patched."
