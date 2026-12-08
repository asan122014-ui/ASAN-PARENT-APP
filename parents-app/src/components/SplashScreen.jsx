function SplashScreen() {
  return <div role="status" aria-label="Opening Asanrides" style={{position:'fixed',inset:0,zIndex:99999,backgroundColor:'#FFFCF5',overflow:'hidden'}}>
    <img src="/Splashscreen%20background.png" alt="" style={{position:'absolute',width:'100%',height:'100%',objectFit:'cover',objectPosition:'center'}} />
    <img src="/splashscreen%20image.png" alt="Asanrides" style={{position:'absolute',left:'50%',top:'46%',transform:'translate(-50%, -50%)',width:'min(76vw, 340px, 58vh)',height:'auto',objectFit:'contain'}} draggable={false} />
  </div>;
}
export default SplashScreen;
