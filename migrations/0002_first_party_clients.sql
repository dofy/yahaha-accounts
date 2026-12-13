INSERT INTO oauthClient (id,clientId,name,redirectUris,scopes,grantTypes,responseTypes,tokenEndpointAuthMethod,applicationType,requirePKCE,skipConsent,subjectType)
VALUES
 ('battleship','battleship','Battleship','["https://battleship.yahaha.net/auth/callback"]','["openid","profile"]','["authorization_code"]','["code"]','none','web',1,1,'public'),
 ('chess-sprout','chess-sprout','Chess Sprout','["https://chess.yahaha.net/auth/callback"]','["openid","profile"]','["authorization_code"]','["code"]','none','web',1,1,'public'),
 ('xiangqi-sprout','xiangqi-sprout','Xiangqi Sprout','["https://xiangqi.yahaha.net/auth/callback"]','["openid","profile"]','["authorization_code"]','["code"]','none','web',1,1,'public');
