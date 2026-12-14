package com.familia.alves.rotina;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetFamiliaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
