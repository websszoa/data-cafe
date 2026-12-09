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
    accountId: 'c01b0bb102c537977d947cc17a893d28', // webstoryboy
    bucket: 'cafezoa-images', // TODO: 버킷 아직 없음
    publicUrl: null, // TODO: 카페조아 도메인 연결 후 입력 (예: 'https://img.cafezoa.com')
    originalDir: 'images/cafezoa/original',
    webpDir: 'images/cafezoa/webp',
    detailsJson: 'data/cafezoa/cafe-details.json',
  },
};
