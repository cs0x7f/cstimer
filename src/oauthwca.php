<?php

require 'WcaOauth.php';

$applicationId = getenv('CSTIMER_WCA_APP_ID');
$applicationSecret = getenv('CSTIMER_WCA_APP_SECRET');
$csTimerTokenSalt = getenv('CSTIMER_WCA_TOKEN_SALT');

$validUrlRe = '/^(https?:\/\/([^\/]*\.)?cstimer\.net\/(new\/|src\/)?(timer\.php)?)(\?.*)?$/i';
$matches = array();

if (preg_match($validUrlRe, $_SERVER['HTTP_REFERER'], $matches) == 0) {
	exit;
}
$timerUrl = $matches[1];

$wca = new WcaOauth(array(
	'applicationId' => $applicationId,
	'applicationSecret' => $applicationSecret,
	'redirectUri' => $timerUrl,
	'scope' => 'public'
));

if(isset($_REQUEST["code"]) && !empty($_REQUEST["code"]) && is_string($_REQUEST["code"])) {
	try {
		$wca->fetchAccessToken($_REQUEST['code']);
		$user = $wca->getUser();
		$cstimer_token = hash('sha256', $csTimerTokenSalt . $user->id);
		print json_encode(array(
			'access_token' => $wca->getAccessToken(),
			'wca_me' => $user,
			'cstimer_token' => $cstimer_token
		));
	} catch (Exception $e) {
		echo $e->getMessage();
		exit;
	}
}
