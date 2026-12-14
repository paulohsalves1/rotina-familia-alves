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

# Ícone das notificações push (FCM)
s = open(p, encoding='utf-8').read()
if 'default_notification_icon' not in s:
    meta = '''    <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_familia" />
        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/notif_familia" />
    </application>'''
    open(p, 'w', encoding='utf-8').write(s.replace('</application>', meta, 1))

# Permissão de alarme exato (lembretes dos remédios no horário certo)
# Android 12: SCHEDULE_EXACT_ALARM; Android 13+: USE_EXACT_ALARM (concedida automaticamente)
s = open(p, encoding='utf-8').read()
permissoes = [
    ('SCHEDULE_EXACT_ALARM', '<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />'),
    ('USE_EXACT_ALARM', '<uses-permission android:name="android.permission.USE_EXACT_ALARM" />'),
]
for nome, linha in permissoes:
    if 'android.permission.' + nome + '"' not in s:
        assert '</manifest>' in s, 'manifest sem </manifest>'
        s = s.replace('</manifest>', '    ' + linha + '\n</manifest>', 1)
open(p, 'w', encoding='utf-8').write(s)

# Assinatura com chave fixa e APK sem modo de depuração (chave vem dos Secrets do GitHub)
g = 'android/app/build.gradle'
s = open(g, encoding='utf-8').read()
if 'ASSINATURA_ARQUIVO' not in s:
    s += """
def chaveArquivo = System.getenv('ASSINATURA_ARQUIVO')
if (chaveArquivo) {
    android {
        signingConfigs {
            debug {
                storeFile file(chaveArquivo)
                storeType 'pkcs12'
                storePassword System.getenv('ASSINATURA_SENHA')
                keyAlias 'familia'
                keyPassword System.getenv('ASSINATURA_SENHA')
            }
        }
        buildTypes {
            debug {
                debuggable false
            }
        }
    }
}
"""
    open(g, 'w', encoding='utf-8').write(s)
