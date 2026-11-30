import fs from "fs";
const resp = await fetch(
  "https://www.realcommercial.com.au/for-sale/qld/?max-price=20000000&min-price=1000000",
  {
    headers: {
      accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
      "accept-language": "en-US,en;q=0.9",
      priority: "u=0, i",
      "sec-ch-ua":
        '"Not:A-Brand";v="99", "Google Chrome";v="145", "Chromium";v="145"',
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-platform": '"macOS"',
      "sec-fetch-dest": "document",
      "sec-fetch-mode": "navigate",
      "sec-fetch-site": "none",
      "sec-fetch-user": "?1",
      "upgrade-insecure-requests": "1",
      cookie:
        "rcauid=18847b5cf8380400fdb6326a5a0300001a090200; Country=NG; AKA_A2=A; disableQualtrics=8970; projectStrataDisplay=1403; split_audience=b; FCCDCF=%5Bnull%2Cnull%2Cnull%2Cnull%2Cnull%2Cnull%2C%5B%5B32%2C%22%5B%5C%225e37e0e7-c6d4-4e1b-88c1-e5346f1d2933%5C%22%2C%5B1781708547%2C530000000%5D%5D%22%5D%5D%5D; __gads=ID=b42fa8bcb0e3226e:T=1781708547:RT=1781708547:S=ALNI_MbRZHdeSunslPoibaL8UZJg2a5PpA; __gpi=UID=00001429438091bd:T=1781708547:RT=1781708547:S=ALNI_MY1gT-M5o_f0SyC8i9osDdc4stb0A; __eoi=ID=901735cb45cdbc6a:T=1781708547:RT=1781708547:S=AA-AfjYVsjMegPCIr44rbgniZ2bY; pageview_counter.srs=1; FCNEC=%5B%5B%22AKsRol9xsyAgOzH9Xy3nOQFekjW7qGbdNC-cKAI6BkW1Adk2jH0KJmjdBw2cVi2YfPjlQ-PjL7upi3mPeqZ2FMzhFriaMR4Cin4mLYv0DtBM4kiHxTv3de2V73BkfgeSwj-qjw6bHI1EM_sq7PqAw69g4vYjCPAFJQ%3D%3D%22%5D%5D; _fbp=fb.2.1781708549749.619170849483505152; _sp_ses.38ca=*; _sp_id.38ca=83c79dcb-7dcd-4716-a531-ad87fc692779.1781708550.1.1781708550.1781708550.98cca612-4cc7-4ad7-ad30-de320f642721; _ga_R60ZQPG565=GS2.1.s1781708550$o1$g0$t1781708550$j60$l0$h0; _ga=GA1.1.35912680.1781708550; _gcl_au=1.1.1099800828.1781708551; utag_main=v_id:019ed61ae3ab000a491d8dafee0305075005406d00942$_sn:1$_se:1%3Bexp-session$_ss:1%3Bexp-session$_st:1781710346988%3Bexp-session$ses_id:1781708546988%3Bexp-session$_pn:1%3Bexp-session$vapi_domain:realcommercial.com.au$dc_visit:1$dc_event:1%3Bexp-session$dc_region:ap-southeast-2%3Bexp-session$_prevpage:rca%3Afor%20sale%3Asearch%20result%20-%20list%3Bexp-1781712151104; s_nr30=1781708551105-New; s_ecid=MCMID%7C90227500107004187572044169226538659316; AMCVS_341225BE55BBF7E17F000101%40AdobeOrg=1; DM_SitId1465=1; DM_SitId1465SecId12711=1; s_cc=true; AMCV_341225BE55BBF7E17F000101%40AdobeOrg=-1124106680%7CMCIDTS%7C20622%7CMCMID%7C90227500107004187572044169226538659316%7CMCAID%7CNONE%7CMCOPTOUT-1781715751s%7CNONE%7CMCAAMLH-1782313351%7C6%7CMCAAMB-1782313351%7Cj8Odv6LonN4r3an7LhD3WZrU1bUpAkFkkiY1ncBR96t2PTI%7CMCSYNCSOP%7C411-20629%7CvVersion%7C5.2.0; QSI_HistorySession=https%3A%2F%2Fwww.realcommercial.com.au%2Ffor-sale%2Fqld%2F%3Fmax-price%3D20000000%26min-price%3D1000000~1781708555046; KP_UIDz-ssn=0bKpFntp5EwEu2qE2IbnBDAj071VeW7aeNjdkg8IpwHgKBmTcBb9TtuDIG7WNxbXCJ99X2rO2AsJ6g3AJaeC5GUbzVqIf8jUOBt4nWxvNDkpgXMJQsb6ydOp3ng0UwCD4jjs8wiZBrMFK8bPwZY66frC483OMIuz5erbzOOeIVJjD8R; KP_UIDz=0bKpFntp5EwEu2qE2IbnBDAj071VeW7aeNjdkg8IpwHgKBmTcBb9TtuDIG7WNxbXCJ99X2rO2AsJ6g3AJaeC5GUbzVqIf8jUOBt4nWxvNDkpgXMJQsb6ydOp3ng0UwCD4jjs8wiZBrMFK8bPwZY66frC483OMIuz5erbzOOeIVJjD8R",
    },
    body: null,
    method: "GET",
  },
);

const text = await resp.text();
console.log(text);
fs.writeFileSync("response.html", text);
