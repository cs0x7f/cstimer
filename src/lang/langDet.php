<?php
$version = "2026.12.25";

function prefered_language($available_languages, $req_lang) {
  if ($req_lang == "auto" && isset($_SERVER['HTTP_ACCEPT_LANGUAGE'])) {
    $req_lang = $_SERVER['HTTP_ACCEPT_LANGUAGE'];
  }
  $req_lang = strtolower($req_lang);
  foreach ($available_languages as $avail_lang) {
    if (substr($req_lang, 0, 5) == $avail_lang) {
      return $avail_lang;
    }
  }
  foreach ($available_languages as $avail_lang) {
    if (substr($req_lang, 0, 2) == substr($avail_lang, 0, 2)) {
      return $avail_lang;
    }
  }
  return 'en-us';
}

if (isset($_REQUEST["lang"]) && !empty($_REQUEST["lang"])) {
  $req_lang = $_REQUEST['lang'];
} else if (isset($_COOKIE["lang"]) && !empty($_COOKIE["lang"])) {
  $req_lang = $_COOKIE['lang'];
} else {
  $req_lang = "auto";
}
if ($req_lang == "cn") {
  $req_lang = "zh-cn";
}

$lang = prefered_language(array("en-us", "ar-sa", "bn-bd", "ca-es", "cs-cz", "da-dk", "de-de", "el-gr", "es-es", "fa-ir", "fi-fi", "fr-fr", "he-il", "hi-in", "hr-hr", "hu-hu", "it-it", "ja-jp", "ko-kr", "lv-lv", "nl-nl", "no-no", "pl-pl", "pt-pt", "ro-ro", "ru-ru", "sk-sk", "sl-si", "sr-sp", "sv-se", "tr-tr", "uk-ua", "vi-vn", "zh-cn", "zh-tw"), $req_lang);

if ($lang == "en-us") { ?>
  <meta name="keywords" content="timer, cstimer, rubiks cube timer, online timer, web timer">
  <title> csTimer - Professional Rubik's Cube Speedsolving/Training Timer </title>
<?php } else if ($lang == "ar-sa") { ?>
  <meta name="keywords" content="مؤقت, cstimer, مؤقت مكعب روبيك, مؤقت عبر الإنترنت, مؤقت ويب">
  <title> csTimer - مؤقت احترافي للسبيدكيوبينغ/التدريب </title>
<?php } else if ($lang == "bn-bd") { ?>
  <meta name="keywords" content="টাইমার, cstimer, রুবিকস কিউব টাইমার, অনলাইন টাইমার, ওয়েব টাইমার">
  <title> csTimer - পেশাদার স্পিডকিউবিং/প্রশিক্ষণ টাইমার </title>
<?php } else if ($lang == "ca-es") { ?>
  <meta name="keywords" content="cronòmetre, cstimer, cronòmetre cub de rubik">
  <title> csTimer - Cronòmetre Professional de Speedsolving/Entrenament de Cubs de Rubik </title>
<?php } else if ($lang == "cs-cz") { ?>
  <meta name="keywords" content="časovač, csčasovač, časovač pro rubikovu kostku, online časovač, web časovač">
  <title> csTimer - Profesionální Speedsolving/Training Časovač pro Rubikovu Kostku </title>
<?php } else if ($lang == "da-dk") { ?>
  <meta name="keywords" content="tidstager, stopur, cstimer, Rubiks terning-tidstager, online tidstager, web tidstager">
  <title> csTimer - Professionel Rubik's Cube Speedsolving/Trænings Timer </title>
<?php } else if ($lang == "de-de") { ?>
  <meta name="keywords" content="Timer, cstimer, Rubiks-Würfel-Timer, Online-Timer, Web-Timer">
  <title> csTimer - Professioneller Rubik's Cube Speedsolving/Training Timer </title>
<?php } else if ($lang == "el-gr") { ?>
  <meta name="keywords" content="χρονόμετρο, cstimer, χρονόμετρο κύβου του Ρούμπικ, διαδικτυακό χρονόμετρο, χρονόμετρο ιστού">
  <title> csTimer - Επαγγελματικό χρονόμετρο speedcubing/προπόνησης </title>
<?php } else if ($lang == "es-es") { ?>
  <meta name="keywords" content="Cronómetro, Temporizador, csTimer, Cronómetro para Cubo de Rubik, Cronómetro online, Cronómetro Web, Temporizador para Cubo de Rubik, Temporizador online, Temporizador Web">
  <title> csTimer - Cronómetro profesional de speedcubing y entrenamiento </title>
<?php } else if ($lang == "fa-ir") { ?>
  <meta name="keywords" content="تایمر, cstimer, تایمر مکعب روبیک, تایمر آنلاین, تایمر وب">
  <title> csTimer - تایمر حرفه‌ای اسپیدکیوبینگ/تمرین </title>
<?php } else if ($lang == "fi-fi") { ?>
  <meta name="keywords" content="ajastin, cstimer, Rubikin kuution ajastin, verkkoajastin, webajastin">
  <title> csTimer - Ammattimainen speedcubing/harjoittelutimeri </title>
<?php } else if ($lang == "fr-fr") { ?>
  <meta name="keywords" content="timer, cstimer, timer de Rubik's Cube, timer en ligne, timer web">
  <title> csTimer - Chronomètre professionnel de résolution/entraînement au Rubik's Cube </title>
<?php } else if ($lang == "he-il") { ?>
  <meta name="keywords" content="טיימר, cstimer, טיימר קיובינג, טיימר אונליין, טיימר באינטרנט">
  <title> csTimer - טיימר קיובינג מקצועי </title>
<?php } else if ($lang == "hi-in") { ?>
  <meta name="keywords" content="टाइमर, cstimer, रूबिक क्यूब टाइमर, ऑनलाइन टाइमर, वेब टाइमर">
  <title> csTimer - पेशेवर स्पीडक्यूबिंग/प्रशिक्षण टाइमर </title>
<?php } else if ($lang == "hr-hr") { ?>
  <meta name="keywords" content="štoperica, cstimer, štoperica rubikove kocke, online štoperica, web štoperica">
  <title> csTimer - Profesionalna štoperica za brzo slaganje Rubikove kocke </title>
<?php } else if ($lang == "hu-hu") { ?>
  <meta name="keywords" content="időmérő, cstimer, Rubik kocka időmérő, online időmérő, webes időmérő">
  <title> csTimer - Professzionális Gyorskockázó/Gyakorló Időmérő </title>
<?php } else if ($lang == "it-it") { ?>
  <meta name="keywords" content="Cronometro, cstimer, cronometro cubo di Rubik, cronometro online, cronometro web">
  <title> csTimer - Cronometro Professionale per Speedcubing/Allenamento </title>
<?php } else if ($lang == "ja-jp") { ?>
  <meta name="keywords" content="タイマー, cstimer, ルービックキューブタイマー, オンラインタイマー, webタイマー">
  <title> csTimer - ルービックキューブのスピードキュービング/トレーニング用タイマー </title>
<?php } else if ($lang == "ko-kr") { ?>
  <meta name="keywords" content="타이머, cstimer, 루빅스 큐브 타이머, 온라인 타이머, 웹 타이머">
  <title> csTimer - 큐브 연습용 초시계 </title>
<?php } else if ($lang == "lv-lv") { ?>
  <meta name="keywords" content="taimeris, cstimer, Rubika kuba taimeris, tiešsaistes taimeris, tīmekļa taimeris">
  <title> csTimer - Profesionāls speedcubing/treniņu taimeris </title>
<?php } else if ($lang == "nl-nl") { ?>
  <meta name="keywords" content="timer, cstimer, Rubiks-kubus-timer, onlinetimer, webtimer">
  <title> csTimer - Professional Rubik's Kubus Snelheid/Training Timer </title>
<?php } else if ($lang == "no-no") { ?>
  <meta name="keywords" content="tidtaker, cstidtaker, rubiks kube tidtaker, tidtaker på nett, nett tidtaker">
  <title> csTimer - Profesjonell Rubiks kube hurtigløsing/treningstimer </title>
<?php } else if ($lang == "pl-pl") { ?>
  <meta name="keywords" content="zegar, cstimer, stoper do kostki Rubika, zegar online, web timer">
  <title> csTimer - Profesjonalny Timer do Speedsolvingu/Treningu </title>
<?php } else if ($lang == "pt-pt") { ?>
  <meta name="keywords" content="cronómetro, cstimer, cronómetro para cubo de Rubik, cronómetro online, cronómetro web">
  <title> csTimer - Cronómetro profissional de speedcubing/treino </title>
<?php } else if ($lang == "ro-ro") { ?>
  <meta name="keywords" content="cronometru, cstimer, cronometru pentru cubul Rubik, cronometru online, cronometru web">
  <title> csTimer - Cronometru profesional pentru speedcubing/antrenament </title>
<?php } else if ($lang == "ru-ru") { ?>
  <meta name="keywords" content="таймер, cstimer, таймер для кубика рубика, онлайн таймер, веб-таймер">
  <title> csTimer - Профессиональный тренировочный таймер для кубика Рубика </title>
<?php } else if ($lang == "sk-sk") { ?>
  <meta name="keywords" content="časovač, cstimer, časovač na Rubikovu kocku, online časovač, webový časovač">
  <title> csTimer - Profesionálny časovač na speedcubing/tréning </title>
<?php } else if ($lang == "sl-si") { ?>
  <meta name="keywords" content="časomerilnik, cstimer, časomerilnik za Rubikovo kocko, spletni časomerilnik, časomerilnik v brskalniku">
  <title> csTimer - Profesionalni časomerilnik za speedcubing/trening </title>
<?php } else if ($lang == "sr-sp") { ?>
  <meta name="keywords" content="тајмер, cstimer, тајмер за Рубикову коцку, онлајн тајмер, веб тајмер">
  <title> csTimer - Професионална штоперица за спидкубинг/тренинг </title>
<?php } else if ($lang == "sv-se") { ?>
  <meta name="keywords" content="timer, cstimer, Rubiks kub-timer, onlinetimer, webbtimer">
  <title> csTimer - Professionell Rubiks kub speedsolving/tränings timer </title>
<?php } else if ($lang == "tr-tr") { ?>
  <meta name="keywords" content="sayaç, cstimer, rübik küp sayacı, çevrimiçi sayaç, web sayacı">
  <title> csTimer - Profesyonel Rubik Küpü Çözüm/Antrenman Kronometresi </title>
<?php } else if ($lang == "uk-ua") { ?>
  <meta name="keywords" content="таймер, cstimer, таймер для кубика Рубіка, онлайн таймер, веб-таймер">
  <title> csTimer - Професійний таймер для спідкубінгу/тренування </title>
<?php } else if ($lang == "vi-vn") { ?>
  <meta name="keywords" content="đồng hồ bấm giờ, cstimer, đồng hồ bấm giờ Rubik, đồng hồ trực tuyến, đồng hồ web">
  <title> csTimer - Đồng hồ bấm giờ luyện tập/thi đấu Rubik chuyên nghiệp </title>
<?php } else if ($lang == "zh-cn") { ?>
  <meta name="keywords" content="计时器, cstimer, 魔方计时器, 在线计时器, 网页计时器">
  <title> csTimer - 魔方竞速训练专用计时器 </title>
<?php } else if ($lang == "zh-tw") { ?>
  <meta name="keywords" content="計時器, cstimer, 魔術方塊計時器, 線上計時器">
  <title> csTimer - 專業的魔術方塊速解計時器 </title>
<?php } else { ?>
  <meta name="keywords" content="timer, cstimer, rubiks cube timer, online timer, web timer">
  <title> csTimer - Professional Rubik's Cube Speedsolving/Training Timer </title>
<?php } ?>
  <script type="text/javascript">
var CSTIMER_VERSION = '<?php echo $version; ?>';
var LANG_SET = '|en-us|ar-sa|bn-bd|ca-es|cs-cz|da-dk|de-de|el-gr|es-es|fa-ir|fi-fi|fr-fr|he-il|hi-in|hr-hr|hu-hu|it-it|ja-jp|ko-kr|lv-lv|nl-nl|no-no|pl-pl|pt-pt|ro-ro|ru-ru|sk-sk|sl-si|sr-sp|sv-se|tr-tr|uk-ua|vi-vn|zh-cn|zh-tw';
var LANG_STR = 'English|العربية|বাংলা|Català|Čeština|Dansk|Deutsch|Ελληνικά|Español|فارسی|Suomi|Français|עברית|हिन्दी|Hrvatski|Magyar|Italiano|日本語|한국어|Latviešu|Nederlands|Norsk|Polski|Português|Română|Русский|Slovenčina|Slovenski|Српски|Svenska|Türkçe|Українська|Tiếng Việt|简体中文|繁體中文';
var LANG_CUR = '<?php echo $lang; ?>';
<?php include('lang/'.$lang.'.js');?>
  </script>
