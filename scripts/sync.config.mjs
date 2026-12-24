// 서비스별 이미지 동기화 설정
// 원본 파일 이름 규칙: <매장ID>-<번호>.jpg  (예: 3733-01.jpg, dirty-trunk-paju-01.jpg)
// runzoa는 detailsJson이 없어서 이름 규칙 없이 그대로 올려요:
//   <대회slug>.jpg (포스터) · <대회slug>-<번호>.jpg (대회 사진)

export const WEBP_QUALITY = 80;
export const CACHE_CONTROL = 'public, max-age=31536000, immutable';

export const services = {
  sbuckzoa: {
    accountId: 'c01b0bb102c537977d947cc17a893d28', // webstoryboy
    bucket: 'sbuckzoa-images',
    publicUrl: 'https://img.sbuckzoa.com',
    originalDir: 'images/sbuckzoa/original',
    webpDir: 'images/sbuckzoa/webp',
    detailsJson: 'data/sbuckzoa/sbuck-details.json',
  },
  cafezoa: {
    accountId: '386be5656e26aef42114bd03b3560f0c', // Richclub9
    bucket: 'cafezoa-images',
    publicUrl: 'https://img.cafezoa.com',
    originalDir: 'images/cafezoa/original',
    webpDir: 'images/cafezoa/webp',
    detailsJson: 'data/cafezoa/cafe-details.json',
  },
  runzoa: {
    accountId: 'c01b0bb102c537977d947cc17a893d28', // webstoryboy
    bucket: 'runzoa-images',
    publicUrl: 'https://img.runzoa.com',
    originalDir: 'images/runzoa/original',
    webpDir: 'images/runzoa/webp',
    detailsJson: null, // 대회 데이터는 runzoa.com 저장소에 있어요 ↓
    marathonDataDir: '../runzoa.com/data', // 업로드 후 marathons_연도.json의 images를 자동으로 맞춰요 (data-cafe 기준 경로)
    resize: { width: 960, height: 1280 }, // 포스터 크기 (runzoa.com과 같아요, 꽉 채워 자르기)
  },
};
