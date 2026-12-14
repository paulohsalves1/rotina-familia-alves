# Copia o widget para o projeto Android gerado pelo Capacitor e registra no manifest
import shutil
shutil.copytree('android-widget/java', 'android/app/src/main/java', dirs_exist_ok=True)
shutil.copytree('android-widget/res', 'android/app/src/main/res', dirs_exist_ok=True)
p = 'android/app/src/main/AndroidManifest.xml'
s = open(p, encoding='utf-8').read()
receiver = """    <receiver android:name=".FamiliaWidget" android:exported="false" android:label="Família Alves">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_familia_info" />
        </receiver>
    </application>"""
assert '</application>' in s, 'manifest sem </application>'
if 'FamiliaWidget' not in s:
    open(p, 'w', encoding='utf-8').write(s.replace('</application>', receiver, 1))
