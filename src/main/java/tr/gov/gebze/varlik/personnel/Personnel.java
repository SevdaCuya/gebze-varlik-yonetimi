package tr.gov.gebze.varlik.personnel;

import tr.gov.gebze.varlik.common.KvkkMasker;

public record Personnel(
        Long id,
        String registrationNumber,
        String firstName,
        String lastName,
        String fullName,
        String title,
        Long departmentId,
        String departmentName,
        Long subUnitId,
        String subUnitName,
        Long roomId,
        String roomNumber,
        String roomName,
        String phone,
        String email,
        Integer isActive
) {
    public Personnel withMaskedContact() {
        return new Personnel(
                id,
                registrationNumber,
                firstName,
                lastName,
                fullName,
                title,
                departmentId,
                departmentName,
                subUnitId,
                subUnitName,
                roomId,
                roomNumber,
                roomName,
                KvkkMasker.maskPhone(phone),
                KvkkMasker.maskEmail(email),
                isActive
        );
    }
}

