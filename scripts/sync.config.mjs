// 서비스별 이미지 동기화 설정
// 원본 파일 이름 규칙: <매장ID>-<번호>.jpg  (예: 3733-01.jpg, dirty-trunk-paju-01.jpg)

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
};
